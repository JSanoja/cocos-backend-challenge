import { z } from 'zod';
import { createEnvValidator, portSchema, requiredString } from './env-validation';

describe('createEnvValidator', () => {
  const validate = createEnvValidator(z.object({ PORT: portSchema, SECRET: requiredString() }));

  it('should return only the declared variables, coerced', () => {
    expect(validate({ PORT: '3000', SECRET: 's', PATH: '/usr/bin' })).toEqual({
      PORT: 3000,
      SECRET: 's',
    });
  });

  it('should list every invalid variable without echoing the rejected values', () => {
    const run = () => validate({ PORT: 'not-a-port' });

    expect(run).toThrow(/PORT/);
    expect(run).toThrow(/SECRET: is required/);
    expect(run).not.toThrow(/not-a-port/);
  });
});
