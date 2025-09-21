import Chat from "./components/Chat";

export default function Page() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-white to-neutral-100">
      <div className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="text-3xl font-bold tracking-tight text-neutral-900 text-center">Private Companion</h1>
        <p className="mt-2 text-center text-neutral-500">Local, private, and fast.</p>

        <div className="mt-8 rounded-2xl bg-white shadow-xl ring-1 ring-black/5">
          <Chat />
        </div>
      </div>
    </div>
  );
}