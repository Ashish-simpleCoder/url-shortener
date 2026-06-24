import crypto from 'crypto'

const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ'

export function generateRandomCode(length: number = 7): string {
   const bytes = crypto.randomBytes(length)
   let result = ''

   for (let i = 0; i < length; i++) {
      //@ts-ignore
      result += ALPHABET[bytes[i] % 62]
   }

   return result
}
