type BoardDisplayProps = {
  board: string[];
};

export function BoardDisplay({ board }: BoardDisplayProps) {
  if (board.length === 0) return null;

  return (
    <div className="mb-4 p-4 bg-green-50 border border-green-300 rounded">
      <h3 className="font-semibold mb-2">Board</h3>
      <div className="flex gap-2">
        {board.map((card, i) => (
          <div key={i} className="px-3 py-2 bg-white border border-gray-300 rounded font-mono">
            {card}
          </div>
        ))}
      </div>
    </div>
  );
}
