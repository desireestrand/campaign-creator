export default function Loading() {
  return (
    <div className="mx-auto flex min-h-[50vh] w-full max-w-xl flex-1 flex-col items-center justify-center gap-4 px-6 py-20 text-center">
      <div className="mx-auto h-10 w-10 animate-spin rounded-full border-b-2 border-pink-600" />
      <p className="text-sm text-gray-500">Laddar innehåll…</p>
    </div>
  );
}
