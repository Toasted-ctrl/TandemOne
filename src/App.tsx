import { useEffect, useState } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { ChatPage } from './pages/chat-page'
import { DecisionsPage } from './pages/decisions-page'
import { LoginPage } from './pages/login-page'
import { SettingsPage } from './pages/settings-page'
import { SettingsPersonalPage } from './pages/settings-personal-page'
import { SettingsUsagePage } from './pages/settings-usage-page'
import { MyDocumentsPage } from './pages/my-documents-page'
import { PlaygroundPage } from './pages/playground-page'
import { TermsPage } from './pages/terms-page'
import { PrivacyPage } from './pages/privacy-page'
import { ManageToolsPage } from './pages/manage-tools-page'
import { ManageModelsPage } from './pages/manage-models-page'
import { ManageProvidersPage } from './pages/manage-providers-page'
import { ManageKeysPage } from './pages/manage-keys-page'
import { ManageUserPrivilegesPage } from './pages/manage-user-privileges-page'
import { MonitorSpendPage } from './pages/monitor-spend-page'
import { getUser } from './services/get-user'

function AuthRedirect() {
    const [target, setTarget] = useState<'/chat' | '/login' | null>(null)

    useEffect(() => {
        getUser()
            .then(() => setTarget('/chat'))
            .catch(() => setTarget('/login'))
    }, [])

    if (!target) return null

    return <Navigate to={target} replace />
}

function App() {
    return (
        <BrowserRouter>
            <Routes>
                <Route path="/" element={<AuthRedirect />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/terms" element={<TermsPage />} />
                <Route path="/privacy" element={<PrivacyPage />} />
                <Route path="/chat" element={<ChatPage />} />
                <Route path="/decisions" element={<DecisionsPage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="/settings/personal" element={<SettingsPersonalPage />} />
                <Route path="/settings/usage" element={<SettingsUsagePage />} />
                <Route path="/my-documents" element={<MyDocumentsPage />} />
                <Route path="/playground" element={<PlaygroundPage />} />
                <Route path="/manage" element={<Navigate to="/manage/tools" replace />} />
                <Route path="/manage/tools" element={<ManageToolsPage />} />
                <Route path="/manage/models" element={<ManageModelsPage />} />
                <Route path="/manage/providers" element={<ManageProvidersPage />} />
                <Route path="/manage/keys" element={<ManageKeysPage />} />
                <Route path="/manage/user-privileges" element={<ManageUserPrivilegesPage />} />
                <Route path="/monitor" element={<Navigate to="/monitor/spend" replace />} />
                <Route path="/monitor/spend" element={<MonitorSpendPage />} />
            </Routes>
        </BrowserRouter>
    )
}

export default App
