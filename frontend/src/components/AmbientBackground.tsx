export const AmbientBackground = () => {
   return (
      <div className='bg-ambient'>
         {/* Blobs */}
         <div
            className='blob top-[-10%] left-[10%] w-[500px] h-[500px]'
            style={{ '--blob-color': '#5E6AD2' } as React.CSSProperties}
         />
         <div
            className='blob bottom-[-10%] right-[10%] w-[600px] h-[600px]'
            style={{ '--blob-color': '#4F46E5' } as React.CSSProperties}
         />
         {/* Grid Overlay */}
         <div className='absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.02)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.02)_1px,transparent_1px)] bg-[size:64px_64px]'></div>
      </div>
   )
}
