type StatusLineProps = {
  street: string;
  actorId: string | null;
  actorToCall: number;
  pot: number;
  lastRaiseSize: number;
};

export function StatusLine({ street, actorId, actorToCall, pot, lastRaiseSize }: StatusLineProps) {
  return (
    <div className="mb-4 p-3 bg-gray-100 border border-gray-300 rounded font-mono text-sm">
      Street: <strong>{street}</strong> | Actor: <strong>{actorId ?? "none"}</strong> |
      ToCall: <strong>{actorToCall}</strong> | Pot: <strong>{pot}</strong> |
      LastRaiseSize: <strong>{lastRaiseSize}</strong>
    </div>
  );
}
