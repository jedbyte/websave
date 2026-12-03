import React, { createContext, useContext } from 'react';

const DEFAULT_ENV = {
  APP_NAME: 'WebSave',
  APP_VERSION: '1.0.0',
  PORT: 3001,
  CLIENT_PORT: 5173,
  DB_PATH: 'data/sessions.db',
  ENABLE_EXTERNAL_FAVICONS: false,
  ENABLE_DAILY_MODE: true,
  ENABLE_CLOUD_SYNC: true,
  ENABLE_PIN_LOCK: true,
  ENABLE_AUTO_SAVE: true,
  AUTO_SAVE_INTERVAL_MINUTES: 15,
  MAX_AUTOSAVE_SNAPSHOTS: 50,
  IGNORE_DOMAINS: 'localhost,127.0.0.1',
  CLOUD_SYNC_MODE: 'local',
  CLOUD_SYNC_API_URL: 'http://localhost:3001/api/sync',
  CLOUD_SYNC_API_KEY: 'local-dev-key'
};

const EnvContext = createContext({ env: DEFAULT_ENV });

export function EnvProvider({ children }) {
  return <EnvContext.Provider value={{ env: DEFAULT_ENV }}>{children}</EnvContext.Provider>;
}

export function useEnv() {
  return useContext(EnvContext);
}