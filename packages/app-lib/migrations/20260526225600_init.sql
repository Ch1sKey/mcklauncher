CREATE TABLE settings (
	id INTEGER NOT NULL CHECK (id = 0),

	max_concurrent_downloads INTEGER NOT NULL DEFAULT 10,
	max_concurrent_writes INTEGER NOT NULL DEFAULT 10,

	theme TEXT NOT NULL DEFAULT 'dark',
	default_page TEXT NOT NULL DEFAULT 'home',
	collapsed_navigation INTEGER NOT NULL DEFAULT TRUE,
	advanced_rendering INTEGER NOT NULL DEFAULT TRUE,
	native_decorations INTEGER NOT NULL DEFAULT FALSE,

	telemetry INTEGER NOT NULL DEFAULT FALSE,
	discord_rpc INTEGER NOT NULL DEFAULT TRUE,
	developer_mode INTEGER NOT NULL DEFAULT FALSE,

	onboarded INTEGER NOT NULL DEFAULT FALSE,

	-- array of strings
	extra_launch_args JSONB NOT NULL,
	-- array of (string, string)
	custom_env_vars JSONB NOT NULL,
	mc_memory_max INTEGER NOT NULL DEFAULT 2048,
	mc_force_fullscreen INTEGER NOT NULL DEFAULT FALSE,
	mc_game_resolution_x INTEGER NOT NULL DEFAULT 854,
	mc_game_resolution_y INTEGER NOT NULL DEFAULT 480,

	hide_on_process_start INTEGER NOT NULL DEFAULT FALSE,

	hook_pre_launch TEXT NULL,
	hook_wrapper TEXT NULL,
	hook_post_exit TEXT NULL,

	custom_dir TEXT NULL,
	prev_custom_dir TEXT NULL,
	migrated INTEGER NOT NULL DEFAULT FALSE,

	personalized_ads INTEGER NOT NULL DEFAULT FALSE,
	toggle_sidebar INTEGER NOT NULL DEFAULT FALSE,
	feature_flags JSONB NOT NULL DEFAULT '{}',
	hide_nametag_skins_page INTEGER NOT NULL DEFAULT 0 CHECK (hide_nametag_skins_page IN (0, 1)),

	skipped_update TEXT NULL,
	pending_update_toast_for_version TEXT NULL,
	auto_download_updates INT NULL,

	version INTEGER NOT NULL DEFAULT 1,
	locale TEXT NOT NULL DEFAULT 'en-US',

	PRIMARY KEY (id)
);

INSERT INTO settings (id, extra_launch_args, custom_env_vars) VALUES (0, jsonb_array(), jsonb_array());

CREATE TABLE java_versions (
	major_version INTEGER NOT NULL,
	full_version TEXT NOT NULL,
	architecture TEXT NOT NULL,
	path TEXT NOT NULL,

	PRIMARY KEY (major_version)
);

CREATE TABLE minecraft_users (
	uuid TEXT NOT NULL,
	active INTEGER NOT NULL DEFAULT FALSE,
	username TEXT NOT NULL,
	access_token TEXT NOT NULL,
	refresh_token TEXT NOT NULL,
	expires INTEGER NOT NULL,

	PRIMARY KEY (uuid)
);

CREATE TABLE minecraft_device_tokens (
	id INTEGER NOT NULL CHECK (id = 0),

	uuid TEXT NOT NULL,
	private_key TEXT NOT NULL,
	x TEXT NOT NULL,
	y TEXT NOT NULL,
	issue_instant INTEGER NOT NULL,
	not_after INTEGER NOT NULL,
	token TEXT NOT NULL,
	display_claims JSONB NOT NULL,

	PRIMARY KEY (id)
);

CREATE TABLE modrinth_users (
	id TEXT NOT NULL,
	active INTEGER NOT NULL DEFAULT FALSE,
	session_id TEXT NOT NULL,
	expires INTEGER NOT NULL,

	PRIMARY KEY (id)
);

CREATE TABLE cache (
	id TEXT NOT NULL,
	data_type TEXT NOT NULL,
	alias TEXT NULL,

	data JSONB NULL,
	expires INTEGER NOT NULL,

	UNIQUE (data_type, alias),
	PRIMARY KEY (id, data_type)
);

CREATE TABLE profiles (
	path TEXT NOT NULL,
	install_stage TEXT NOT NULL,

	name TEXT NOT NULL,
	icon_path TEXT NULL,

	game_version TEXT NOT NULL,
	mod_loader TEXT NOT NULL,
	mod_loader_version TEXT NULL,

	-- array of strings
	groups JSONB NOT NULL,

	linked_project_id TEXT NULL,
	linked_version_id TEXT NULL,
	locked INTEGER NULL,

	created INTEGER NOT NULL,
	modified INTEGER NOT NULL,
	last_played INTEGER NULL,

	submitted_time_played INTEGER NOT NULL DEFAULT 0,
	recent_time_played INTEGER NOT NULL DEFAULT 0,

	override_java_path TEXT NULL,

	-- array of strings
	override_extra_launch_args JSONB NOT NULL,
	-- array of (string, string)
	override_custom_env_vars JSONB NOT NULL,

	override_mc_memory_max INTEGER NULL,
	override_mc_force_fullscreen INTEGER NULL,
	override_mc_game_resolution_x INTEGER NULL,
	override_mc_game_resolution_y INTEGER NULL,

	override_hook_pre_launch TEXT NULL,
	override_hook_wrapper TEXT NULL,
	override_hook_post_exit TEXT NULL,

	protocol_version INTEGER NULL,
	launcher_feature_version TEXT NOT NULL DEFAULT 'none',

	PRIMARY KEY (path)
);

CREATE TABLE processes (
	pid INTEGER NOT NULL,
	start_time INTEGER NOT NULL,
	name TEXT NOT NULL,
	executable TEXT NOT NULL,
	profile_path TEXT NOT NULL,
	post_exit_command TEXT NULL,

	UNIQUE (pid),
	PRIMARY KEY (pid),
	FOREIGN KEY (profile_path) REFERENCES profiles(path)
);
CREATE INDEX processes_profile_path ON processes(profile_path);

CREATE TABLE join_log (
	profile_path TEXT NOT NULL,
	host TEXT NOT NULL,
	port INTEGER NOT NULL,
	join_time INTEGER NOT NULL,

	PRIMARY KEY (profile_path, host, port),
	FOREIGN KEY (profile_path) REFERENCES profiles(path) ON DELETE CASCADE
);
CREATE INDEX join_log_profile_path ON join_log(profile_path);

CREATE TABLE default_minecraft_capes (
	minecraft_user_uuid TEXT NOT NULL,
	id TEXT NOT NULL,

	PRIMARY KEY (minecraft_user_uuid, id)
);

CREATE TRIGGER default_minecraft_capes_user_uuid_insert_check
	BEFORE INSERT ON default_minecraft_capes FOR EACH ROW
	BEGIN
		SELECT CASE WHEN NOT EXISTS (
			SELECT 1 FROM minecraft_users WHERE uuid = NEW.minecraft_user_uuid
		) THEN RAISE(ABORT, 'Cannot add a default cape for an unknown Minecraft user UUID') END;
	END;

CREATE TRIGGER default_minecraft_capes_user_uuid_update_check
	BEFORE UPDATE ON default_minecraft_capes FOR EACH ROW
	BEGIN
		SELECT CASE WHEN NOT EXISTS (
			SELECT 1 FROM minecraft_users WHERE uuid = NEW.minecraft_user_uuid
		) THEN RAISE(ABORT, 'Cannot change a default cape to refer to an unknown Minecraft user UUID') END;
	END;

CREATE TRIGGER default_minecraft_capes_user_uuid_update_cascade
	AFTER UPDATE OF uuid ON minecraft_users FOR EACH ROW
	BEGIN
		UPDATE default_minecraft_capes SET minecraft_user_uuid = NEW.uuid WHERE minecraft_user_uuid = OLD.uuid;
	END;

-- Parent table must exist before custom_minecraft_skins (FK to texture_key).
CREATE TABLE custom_minecraft_skin_textures (
	texture_key TEXT NOT NULL,
	texture BLOB NOT NULL,

	PRIMARY KEY (texture_key)
);

CREATE TABLE custom_minecraft_skins (
	minecraft_user_uuid TEXT NOT NULL,
	texture_key TEXT NOT NULL,
	variant TEXT NOT NULL CHECK (variant IN ('CLASSIC', 'SLIM', 'UNKNOWN')),
	cape_id TEXT,

	PRIMARY KEY (minecraft_user_uuid, texture_key, variant, cape_id),
	FOREIGN KEY (texture_key) REFERENCES custom_minecraft_skin_textures(texture_key)
		ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TRIGGER custom_minecraft_skins_user_uuid_insert_check
	BEFORE INSERT ON custom_minecraft_skins FOR EACH ROW
	BEGIN
		SELECT CASE WHEN NOT EXISTS (
			SELECT 1 FROM minecraft_users WHERE uuid = NEW.minecraft_user_uuid
		) THEN RAISE(ABORT, 'Cannot add a custom skin for an unknown Minecraft user UUID') END;
	END;

CREATE TRIGGER custom_minecraft_skins_user_uuid_update_check
	BEFORE UPDATE ON custom_minecraft_skins FOR EACH ROW
	BEGIN
		SELECT CASE WHEN NOT EXISTS (
			SELECT 1 FROM minecraft_users WHERE uuid = NEW.minecraft_user_uuid
		) THEN RAISE(ABORT, 'Cannot change a custom skin to refer to an unknown Minecraft user UUID') END;
	END;

CREATE TRIGGER custom_minecraft_skins_user_uuid_update_cascade
	AFTER UPDATE OF uuid ON minecraft_users FOR EACH ROW
	BEGIN
		UPDATE custom_minecraft_skins SET minecraft_user_uuid = NEW.uuid WHERE minecraft_user_uuid = OLD.uuid;
	END;

CREATE TRIGGER custom_minecraft_skin_texture_delete_cleanup
	AFTER DELETE ON custom_minecraft_skins FOR EACH ROW
	BEGIN
		DELETE FROM custom_minecraft_skin_textures WHERE texture_key NOT IN (
			SELECT texture_key FROM custom_minecraft_skins
		);
	END;

CREATE TABLE attached_world_data (
	profile_path TEXT NOT NULL,
	world_type TEXT CHECK (world_type IN ('singleplayer', 'server')) NOT NULL,
	world_id TEXT NOT NULL,
	display_status TEXT NOT NULL DEFAULT 'normal',
	project_id TEXT,
	content_kind TEXT,

	PRIMARY KEY (profile_path, world_type, world_id),
	FOREIGN KEY (profile_path) REFERENCES profiles(path) ON DELETE CASCADE
);
CREATE INDEX attached_world_data_profile_path ON attached_world_data(profile_path);
