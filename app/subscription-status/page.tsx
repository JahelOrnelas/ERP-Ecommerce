import SubscriptionStatusPage from '../../components/Subscription/SubscriptionStatusPage';
import ProtectedRoute from '../../components/auth/ProtectedRoute';

export default function SubscriptionStatus() {
  return (
    <ProtectedRoute>
      <SubscriptionStatusPage />
    </ProtectedRoute>
  );
}

