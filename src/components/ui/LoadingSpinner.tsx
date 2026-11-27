export default function LoadingSpinner() {
  return (
    <div className="mx-auto flex min-h-[50vh] w-full max-w-xl flex-1 flex-col items-center justify-center gap-3 px-6 py-20 text-center">
      <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-gray-200 border-t-pink-600" />
      <p className="text-xs text-gray-500">Laddar…</p>
    </div>
  );
}
