export default function Button({ children }) {
  return (
    <button className="w-full h-11 bg-teal-600 hover:bg-teal-700 nm-brand-action text-white rounded-lg font-bold">
      {children}
    </button>
  );
}
