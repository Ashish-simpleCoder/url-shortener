import { generateRandomCode } from '../../utils'
import { urlRepository } from './url.repository'

const MAX_RETRIES = 5

export const urlService = {
   async createUrl(longUrl: string) {
      for (let i = 0; i < MAX_RETRIES; i++) {
         try {
            const shortCode = generateRandomCode(7)

            const url = await urlRepository.createUrl(longUrl, shortCode)
            return url
         } catch (error) {
            console.log(error)
            // P2002 = Unique constraint violation in Prisma
            // if (
            //   error instanceof Prisma.PrismaClientKnownRequestError &&
            //   error.code === "P2002"
            // ) {
            //   if (attempt === MAX_RETRIES) {
            //     throw new Error(
            //       `Failed to generate unique short code after ${MAX_RETRIES} attempts`,
            //     );
            //   }
            //   // Retry with a new random code
            //   continue;
            // }

            // Re-throw non-collision errors
            throw error
         }
      }
   },
   async getUrl(shortCode: string) {
      try {
         const res = await urlRepository.getUrl(shortCode)
         return res
      } catch (err) {}
   },
   async updateUrl(newAccessCount: number, shortCode: string) {
      try {
         const res = await urlRepository.updateUrl(newAccessCount, shortCode)
         return res
      } catch (err) {}
   },
   async deleteUrl(shortCode: string) {
      try {
         const res = await urlRepository.deleteUrl(shortCode)
         return res
      } catch (err) {}
   },
}
