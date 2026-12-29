import { LegalPage, type LegalSection } from "../components/legal-page"
import { contactEmail, operatorName, projectName } from "../utils/site-info"

const LAST_UPDATED = "December 29, 2026"

const operator = operatorName ?? "an individual"
const contact = contactEmail ? `email ${contactEmail}` : "reach out to the administrator who gave you access"

const sections: LegalSection[] = [
    {
        title: "1. Overview",
        body: `This Privacy Policy explains what information ${projectName} (the "Service") collects when you use it, how that information is used, and the choices you have. The Service is run privately by ${operator} for a limited group of invited users. We only collect what we need to run it. Where this policy says to contact us, ${contact}.`,
    },
    {
        title: "2. Information from your Google account",
        body: "When you sign in with Google, we receive basic profile information such as your name, email address and a unique account identifier. We use this to create and identify your account. We do not receive your Google password.",
    },
    {
        title: "3. Content you provide",
        body: "We store the content you create or upload so the Service can work: uploaded documents, saved memories, skills, and the configurations of your chat and decision agents. Uploaded documents, memories and skill descriptions are processed into a searchable index so your models and agents can retrieve them. We also store your chats, in encrypted form, so the model can follow the conversation. Administrators cannot read them through the Service. The person who runs the Service controls the encryption keys, so could technically decrypt them. The information you enter when running a decision agent is processed to produce an answer, but is not currently stored.",
    },
    {
        title: "4. Usage records",
        body: "Each time a model or agent answers you, we record which model was used, the conversation it belongs to, the number of tokens processed, the resulting cost and when it happened, linked to your account. Likewise, each time you use voice input, we record the length of the audio, the transcription model used, the resulting cost and when it happened. These records do not contain your messages or recordings. We use them to track the cost of the Service and to apply the spending limit on your account. Administrators can look up your accounts by email address and see how much each has spent, the tokens and models used, how much audio was transcribed, its spending limit and which MCP servers it can use.",
    },
    {
        title: "5. Sharing with AI providers and tools",
        body: "When you use a model or agent, your messages or inputs and any relevant content (such as retrieved documents, memories or tool results) are sent to the AI provider that runs the model and, where enabled, to tools such as web search or MCP servers. If you use an agent someone shared with you, its owner chose the model and tools. If you share an agent, the people you share it with can use it, and you can see the user IDs of everyone it is shared with. AI providers and external tools process the data under their own privacy policies. We do not sell your personal information.",
    },
    {
        title: "6. Voice recordings and transcription",
        body: "Voice input is optional, and only available if an administrator has enabled it for your account. Your browser asks for your permission before the Service can use your microphone, and the Service only records after you press the microphone button, until you press Done or Cancel. If you cancel, the recording is discarded and not sent anywhere. When you finish a recording, the audio is sent to our server and from there to OpenAI, which converts it to text. OpenAI processes your recording under its own terms and privacy policy. We do not store the audio; it is only held temporarily while it is being processed. We do store the resulting text, in encrypted form and linked to your account. As with chats, administrators cannot read it through the Service. The text is placed in your message box, where you can edit it before sending. Once sent, it is handled like any other message, as described above. If you never use voice input, nothing is recorded or sent to OpenAI for transcription.",
    },
    {
        title: "7. Cookies and local storage",
        body: "We use a session cookie to keep you signed in. Your browser's local storage holds your theme preference (light, dark, funky, atelier, atelier-dark or system), the model and agent you last used (including their names), and display preferences such as whether enabled models and providers are sorted first. These settings stay in this browser and are not used for advertising or analytics. Like other browser storage, they are accessible to scripts running on the same site, so do not treat them as secrets. While the app is open, your browser may also temporarily store a version number so the app can update itself. We do not use advertising or third-party analytics cookies.",
    },
    {
        title: "8. Data retention and deletion",
        body: "We keep your account information and the content you store for as long as your account is active. You can delete uploaded documents, memories, skills and agents from within the Service at any time. Chats and transcribed text cannot be deleted from within the Service yet, and are currently kept for as long as your account is active. We plan to delete chats automatically after 30 days, and to start storing decision inputs for no more than 30 days. We will update this policy when that changes. Browser preferences remain in your browser's local storage after sign-out, but you can remove them by clearing site data in your browser; deleting browser data also signs you out of the Service. Deleting your account does not automatically clear local storage on your devices. To have your account deleted, contact us. This also removes your server-side content, including your chats and transcribed text. We may keep usage records for a period afterwards for financial administration, but they will no longer be linked to you.",
    },
    {
        title: "9. Security",
        body: "We use reasonable technical and organizational measures to protect your information, including encrypted connections. No method of transmission or storage is completely secure, so we cannot guarantee absolute security.",
    },
    {
        title: "10. Your rights",
        body: "Depending on where you live, you may have the right to access, correct, export or delete your personal information, or to object to certain processing. Contact us to exercise these rights. Local browser preferences can be viewed and deleted directly through your browser settings.",
    },
    {
        title: "11. Changes to this policy",
        body: "We may update this Privacy Policy from time to time. When we do, we will revise the date at the top of this page. Continued use of the Service after changes take effect means you accept the updated policy.",
    },
]

export function PrivacyPage() {
    return <LegalPage title="Privacy Policy" lastUpdated={LAST_UPDATED} sections={sections} />
}
