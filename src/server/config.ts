/** The login comes only from the environment. A missing variable stops the server from starting. */
export function readConfig(env: Record<string, string | undefined>) {
  const required = (name: string): string => {
    const value = env[name];
    if (!value) throw new Error(`${name} is not set. See .env.example.`);
    return value;
  };
  return {
    databaseUrl: required('DATABASE_URL'),
    demoUser: required('DEMO_USER'),
    demoPassword: required('DEMO_PASSWORD'),
    openAiApiKey: env.OPENAI_API_KEY || null,
  };
}
