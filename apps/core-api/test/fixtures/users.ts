import type { User } from '../../src/modules/users/domain/user';

/** The 4 users of the Cocos seed (`database.sql`, verified against Neon in WU-02). */
export const SEED_USERS: User[] = [
  { id: 1, email: 'emiliano@test.com', accountNumber: '10001' },
  { id: 2, email: 'jose@test.com', accountNumber: '10002' },
  { id: 3, email: 'francisco@test.com', accountNumber: '10003' },
  { id: 4, email: 'juan@test.com', accountNumber: '10004' },
];
