export interface Config {
  databaseUrl: string;
  demoUser: string;
  demoPassword: string;
}

/** The login comes only from the environment. A missing variable stops the server from starting. */
export function readConfig(env: Record<string, string | undefined>): Config {
  const required = (name: string): string => {
    const value = env[name];
    if (!value) throw new Error(`${name} is not set. See .env.example.`);
    return value;
  };
  return {
    databaseUrl: required('DATABASE_URL'),
    demoUser: required('DEMO_USER'),
    demoPassword: required('DEMO_PASSWORD'),
  };
}
