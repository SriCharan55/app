import React from 'react'
import {BrowserRouter as Router,Routes,Route}  from "react-router-dom"
import {Toaster} from "react-hot-toast"

import LandingPage from './pages/LandingPage'
const Dashboard = React.lazy(() => import('./pages/Home/Dashboard'))
const InterviewPrep = React.lazy(() => import('./pages/InterviewPrep/InterviewPrep'))
import UserProvider from './context/UserProvider'

const App = () => {
  return (
    <UserProvider>
    <div>
      <Router>
        <React.Suspense fallback={<p role="status">Loading…</p>}><Routes>
          {/* Default Routes */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/interview-prep/:sessionId" element={<InterviewPrep />} />
        </Routes></React.Suspense>
      </Router>

      <Toaster 
       toastOptions={{
        className: "",
        style: {
          fontSize: "13px"
        },


       }}
      />

    </div>
    </UserProvider>
  )
}

export default App