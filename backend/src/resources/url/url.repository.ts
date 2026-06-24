import { dbPool } from '../../configs/db'

export const urlRepository = {
   createUrl: async (longUrl: string, shortCode: string) => {
      const res = await dbPool.query(`INSERT INTO urls (long_url, short_code) VALUES ($1, $2) RETURNING *`, [
         longUrl,
         shortCode,
      ])
      return res.rows[0]
   },
   getUrl: async (shortCode: string) => {
      const res = await dbPool.query(`SELECT long_url FROM urls where short_code=$1`, [shortCode])
      return res.rows[0]
   },
}
