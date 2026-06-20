import { BrowserRouter, Routes, Route, useParams } from 'react-router-dom';
import LandingPage from './pages/LandingPage';
import Workspace from './pages/Workspace';
import './index.css';

function WorkspaceRoute() {
  const { projectName } = useParams();
  return <Workspace key={projectName} />;
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/workspace/:projectName" element={<WorkspaceRoute />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
