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
      const res = await dbPool.query(`SELECT long_url, access_count, expire_at FROM urls where short_code=$1`, [
         shortCode,
      ])
      return res.rows[0]
   },
   updateUrl: async (newAccessCount: number, shortCode: string) => {
      const res = await dbPool.query(`UPDATE urls SET access_count = $1 WHERE short_code = $2`, [
         newAccessCount,
         shortCode,
      ])
      return res.rows[0]
   },
   deleteUrl: async (shortCode: string) => {
      const res = await dbPool.query(`DELETE from urls WHERE short_code = $1`, [shortCode])
      return res.rows[0]
   },
}
