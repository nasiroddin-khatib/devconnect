const { Pool } = require('pg');

const {
  SecretsManagerClient,
  GetSecretValueCommand
} = require('@aws-sdk/client-secrets-manager');

const client = new SecretsManagerClient({
  region: 'ap-south-1'
});

async function getDBPool() {

  try {

    const response = await client.send(
      new GetSecretValueCommand({
        SecretId: 'devconnect-rds-secret'
      })
    );

    const secret = JSON.parse(response.SecretString);

    const pool = new Pool({
      host: secret.host,
      port: secret.port,
      user: secret.username,
      password: secret.password,
      database: secret.dbname,
      ssl: {
        rejectUnauthorized: false
      }
    });

    return pool;

  } catch (error) {

    console.log(error);

    throw error;
  }
}

module.exports = getDBPool;
