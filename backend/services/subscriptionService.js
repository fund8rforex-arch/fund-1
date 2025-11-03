import { supabase } from '../config/supabase.js';
import emailService from './emailService.js';

class SubscriptionService {
  constructor() {
    this.expiryCheckInterval = null;
  }

  async expireSubscriptions() {
    try {
      console.log('🔄 Checking for expired subscriptions...');

      const { data, error } = await supabase.rpc('expire_subscriptions');

      if (error) {
        console.error('Error expiring subscriptions:', error);
        return { success: false, error: error.message };
      }

      const expiredCount = data[0]?.expired_count || 0;
      const expiredIds = data[0]?.expired_ids || [];

      if (expiredCount > 0) {
        console.log(`✅ Expired ${expiredCount} subscriptions`);

        for (const enrollmentId of expiredIds) {
          await this.notifyExpiry(enrollmentId);
        }
      } else {
        console.log('ℹ️  No subscriptions to expire');
      }

      return {
        success: true,
        expired_count: expiredCount,
        expired_ids: expiredIds
      };
    } catch (error) {
      console.error('Error in expireSubscriptions:', error);
      return { success: false, error: error.message };
    }
  }

  async notifyExpiry(enrollmentId) {
    try {
      const { data: enrollment, error } = await supabase
        .from('subscription_enrollments')
        .select(`
          *,
          subscription_products (*),
          auth.users!inner (email)
        `)
        .eq('id', enrollmentId)
        .single();

      if (error || !enrollment) {
        console.error('Error fetching enrollment for notification:', error);
        return;
      }

      const userEmail = enrollment.users?.email;
      if (!userEmail) {
        console.warn('No email found for expired subscription:', enrollmentId);
        return;
      }

      await emailService.sendEmail({
        to: userEmail,
        subject: 'Your Subscription Has Expired',
        template: 'subscription-expired',
        data: {
          productName: enrollment.subscription_products?.name,
          expiredDate: new Date(enrollment.expires_at).toLocaleDateString(),
          renewalUrl: `${process.env.FRONTEND_URL}/subscriptions`
        }
      });

      console.log(`📧 Sent expiry notification to ${userEmail}`);
    } catch (error) {
      console.error('Error sending expiry notification:', error);
    }
  }

  async notifyUpcomingExpiry() {
    try {
      console.log('🔄 Checking for subscriptions expiring soon...');

      const sevenDaysFromNow = new Date();
      sevenDaysFromNow.setDate(sevenDaysFromNow.getDate() + 7);

      const { data: upcomingExpirations, error } = await supabase
        .from('subscription_enrollments')
        .select(`
          *,
          subscription_products (*)
        `)
        .eq('status', 'active')
        .lte('expires_at', sevenDaysFromNow.toISOString())
        .gte('expires_at', new Date().toISOString());

      if (error) {
        console.error('Error fetching upcoming expirations:', error);
        return;
      }

      if (!upcomingExpirations || upcomingExpirations.length === 0) {
        console.log('ℹ️  No subscriptions expiring soon');
        return;
      }

      console.log(`📧 Found ${upcomingExpirations.length} subscriptions expiring soon`);

      for (const enrollment of upcomingExpirations) {
        await this.notifyUpcoming(enrollment);
      }
    } catch (error) {
      console.error('Error in notifyUpcomingExpiry:', error);
    }
  }

  async notifyUpcoming(enrollment) {
    try {
      const { data: user } = await supabase.auth.admin.getUserById(enrollment.user_id);

      if (!user?.user?.email) {
        console.warn('No email found for user:', enrollment.user_id);
        return;
      }

      const daysUntilExpiry = Math.ceil(
        (new Date(enrollment.expires_at) - new Date()) / (1000 * 60 * 60 * 24)
      );

      await emailService.sendEmail({
        to: user.user.email,
        subject: 'Your Subscription is Expiring Soon',
        template: 'subscription-expiring-soon',
        data: {
          productName: enrollment.subscription_products?.name,
          daysUntilExpiry,
          expiryDate: new Date(enrollment.expires_at).toLocaleDateString(),
          renewalUrl: `${process.env.FRONTEND_URL}/subscriptions`
        }
      });

      console.log(`📧 Sent upcoming expiry notification to ${user.user.email}`);
    } catch (error) {
      console.error('Error sending upcoming expiry notification:', error);
    }
  }

  async checkActiveSubscription(userId, challengeType = null, accountSize = null) {
    try {
      const { data, error } = await supabase.rpc('get_active_subscription', {
        p_user_id: userId,
        p_challenge_type: challengeType,
        p_account_size: accountSize
      });

      if (error) {
        console.error('Error checking active subscription:', error);
        return null;
      }

      return data && data.length > 0 ? data[0] : null;
    } catch (error) {
      console.error('Error in checkActiveSubscription:', error);
      return null;
    }
  }

  async consumeBenefit(enrollmentId, userChallengeId, benefitType) {
    try {
      const { data, error } = await supabase.rpc('consume_subscription_benefit', {
        p_enrollment_id: enrollmentId,
        p_user_challenge_id: userChallengeId,
        p_benefit_type: benefitType
      });

      if (error) {
        console.error('Error consuming benefit:', error);
        return { success: false, error: error.message };
      }

      return data;
    } catch (error) {
      console.error('Error in consumeBenefit:', error);
      return { success: false, error: error.message };
    }
  }

  async getVIPMembership(userId) {
    try {
      const { data, error } = await supabase
        .from('vip_memberships')
        .select('*')
        .eq('user_id', userId)
        .eq('status', 'active')
        .order('created_at', { ascending: false })
        .maybeSingle();

      if (error) {
        console.error('Error fetching VIP membership:', error);
        return null;
      }

      return data;
    } catch (error) {
      console.error('Error in getVIPMembership:', error);
      return null;
    }
  }

  startExpiryCheck(intervalMinutes = 60) {
    if (this.expiryCheckInterval) {
      console.log('⚠️  Expiry check already running');
      return;
    }

    console.log(`🚀 Starting subscription expiry check (every ${intervalMinutes} minutes)`);

    this.expireSubscriptions();

    this.expiryCheckInterval = setInterval(async () => {
      await this.expireSubscriptions();
    }, intervalMinutes * 60 * 1000);
  }

  startUpcomingExpiryCheck(intervalHours = 24) {
    console.log(`🚀 Starting upcoming expiry check (every ${intervalHours} hours)`);

    this.notifyUpcomingExpiry();

    setInterval(async () => {
      await this.notifyUpcomingExpiry();
    }, intervalHours * 60 * 60 * 1000);
  }

  stopExpiryCheck() {
    if (this.expiryCheckInterval) {
      clearInterval(this.expiryCheckInterval);
      this.expiryCheckInterval = null;
      console.log('⏹️  Stopped subscription expiry check');
    }
  }

  async generateInvoice(enrollmentId) {
    try {
      const { data: enrollment, error } = await supabase
        .from('subscription_enrollments')
        .select(`
          *,
          subscription_products (*),
          transactions (*)
        `)
        .eq('id', enrollmentId)
        .single();

      if (error || !enrollment) {
        console.error('Error fetching enrollment for invoice:', error);
        return { success: false, error: 'Enrollment not found' };
      }

      const transaction = enrollment.transactions;
      if (!transaction) {
        return { success: false, error: 'Transaction not found' };
      }

      const invoice = {
        invoice_number: transaction.invoice_number || `SUB-${Date.now()}`,
        date: new Date(enrollment.created_at).toLocaleDateString(),
        customer_id: enrollment.user_id,
        items: [
          {
            description: enrollment.subscription_products.name,
            quantity: 1,
            unit_price: enrollment.subscription_products.price,
            total: enrollment.subscription_products.price
          }
        ],
        subtotal: enrollment.subscription_products.price,
        total: enrollment.subscription_products.price,
        payment_status: transaction.payment_status,
        payment_method: transaction.payment_method
      };

      return { success: true, invoice };
    } catch (error) {
      console.error('Error generating invoice:', error);
      return { success: false, error: error.message };
    }
  }
}

const subscriptionService = new SubscriptionService();
export default subscriptionService;
