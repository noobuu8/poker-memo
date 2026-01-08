type PlayerVM = {
  id: string;
  stack: number;
  status?: string;
  committed?: number;
};

type PlayersDisplayProps = {
  players: PlayerVM[];
  title?: string;
};

export function PlayersDisplay({ players, title = "Players" }: PlayersDisplayProps) {
  return (
    <div className="mb-4 p-4 bg-blue-50 border border-blue-300 rounded">
      <h3 className="font-semibold mb-2">{title}</h3>
      <div className="grid grid-cols-3 gap-4">
        {players.map((p) => (
          <div key={p.id} className="p-2 bg-white border rounded">
            <div className="font-semibold">{p.id}</div>
            <div className="text-sm">Stack: {p.stack}</div>
            {p.committed !== undefined && (
              <div className="text-sm">Committed: {p.committed}</div>
            )}
            {p.status && <div className="text-sm">Status: {p.status}</div>}
          </div>
        ))}
      </div>
    </div>
  );
}
