/** The game from the error screens, with an address of its own. */
import { useCallback } from 'react';
import { useNavigate } from 'react-router';
import { Runner } from '../camp/Runner.tsx';

export function GamePage() {
  const navigate = useNavigate();
  const leave = useCallback(() => void navigate('/'), [navigate]);
  return <Runner onLeave={leave} />;
}
