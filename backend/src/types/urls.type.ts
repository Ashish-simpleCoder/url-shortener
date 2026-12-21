export interface CreateUrlRequest {
   url: string
   customAlias?: string
}
export interface CreateUrlResponse {
   shortCode: string
   shortUrl: string
   originalUrl: string
   createdAt: Date
}

export interface UrlStatsResponse {
   shortCode: string
   shortUrl: string
   originalUrl: string
   createdAt: Date
   clickCount: number
   id: string
}
