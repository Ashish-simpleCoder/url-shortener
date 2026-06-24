import { Pool } from 'pg'

export const dbPool = new Pool({
   user: 'postgres',
   password: 'admin',
   host: 'localhost',
   port: 5432,
   database: 'url-shortener',
})
