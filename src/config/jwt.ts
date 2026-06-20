import jwt from 'jsonwebtoken';
import { isNil } from 'lodash-es';

let secret: string;

interface Payload<T> extends jwt.JwtPayload {
  data: T;
}

function getSecret() {
  if (!isNil(secret)) {
    return secret;
  }
  if (isNil(process.env.JWT_SECRET) || process.env.JWT_SECRET.length < 16) {
    throw new Error('(jwt.ts) Error: Environment variable JWT_SECRET must be set and be a random string of length >= 16.');
  }
  secret = process.env.JWT_SECRET;
  return secret;
}

function sign(data: object, expiresIn?: number) {
  return jwt.sign({ data }, getSecret(), { expiresIn });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function verify<T = any>(token: string): T {
  const payload = <Payload<T>>jwt.verify(token, getSecret());
  return payload.data;
}

export { sign, verify };
