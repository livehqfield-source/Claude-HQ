import { LiveHQ3D } from './hq3d';

/**
 * App shell. The 3D headquarters is a self-contained module (src/hq3d) — mount
 * <LiveHQ3D /> inside any existing dashboard route; it only needs the /api/hq backend.
 */
export default function App() {
  return <LiveHQ3D />;
}
