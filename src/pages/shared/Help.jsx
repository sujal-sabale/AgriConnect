import { HelpCircle, Mail } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout';
import DashboardCard from '../../components/common/DashboardCard';

const FAQS = [
  {
    q: 'How do Farmers and Shopkeepers use the same Community?',
    a: 'Both roles connect to the single /community feed. You can filter by Farmers, Shopkeepers, Questions, or Following, share media or documents, vote in polls, and message anyone directly.',
  },
  {
    q: 'Are market prices, AI guidance, and orders live?',
    a: 'Weather forecasts (OpenWeather), APMC mandi rates (Agmarknet), government scheme bulletins, the multilingual Gemini Voice Assistant, orders, cloud image uploads, and real-time Socket.IO messaging & notifications are connected live.',
  },
  {
    q: 'How do I report spam or block a user?',
    a: 'Open the three-dot menu on any post or open a user profile and choose Report Post or Block User. Blocked accounts can be managed anytime under Settings or Notifications.',
  },
];

export default function Help() {
  return (
    <DashboardLayout>
      <div className="dashboard-stack" style={{ maxWidth: '840px' }}>
        <DashboardCard
          title="Help &amp; Support"
          subtitle="Guides for using AgriConnect in English, Hindi, and Marathi"
        >
          <div className="compact-list">
            {FAQS.map((item, idx) => (
              <div className="faq-item-box" key={idx}>
                <div className="post-author-row" style={{ marginBottom: '4px' }}>
                  <HelpCircle size={16} className="text-brand" />
                  <strong>{item.q}</strong>
                </div>
                <p className="post-meta">{item.a}</p>
              </div>
            ))}
          </div>

          <div className="detail-list" style={{ marginTop: '18px' }}>
            <div className="detail-row">
              <strong><Mail size={14} style={{ verticalAlign: 'middle' }} /> Support Email</strong>
              <span>support@agriconnect.example</span>
            </div>
          </div>
        </DashboardCard>
      </div>
    </DashboardLayout>
  );
}

