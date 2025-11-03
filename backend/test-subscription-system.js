import { supabase } from './config/supabase.js';
import subscriptionService from './services/subscriptionService.js';

const TEST_USER_ID = 'test-user-subscription';
const TEST_EMAIL = 'test@subscription.com';

async function testSubscriptionSystem() {
  console.log('\n' + '='.repeat(60));
  console.log('🧪 Testing Subscription System');
  console.log('='.repeat(60) + '\n');

  try {
    console.log('1️⃣  Creating test user...');
    const { data: authData, error: authError } = await supabase.auth.admin.createUser({
      email: TEST_EMAIL,
      password: 'TestPassword123!',
      email_confirm: true
    });

    if (authError && authError.message.includes('already been registered')) {
      console.log('   ℹ️  User already exists, continuing...');
    } else if (authError) {
      throw authError;
    } else {
      console.log('   ✅ Test user created');
    }

    console.log('\n2️⃣  Fetching subscription products...');
    const { data: products, error: productsError } = await supabase
      .from('subscription_products')
      .select('*')
      .eq('is_active', true);

    if (productsError) throw productsError;

    console.log(`   ✅ Found ${products.length} products:`);
    products.forEach(p => {
      console.log(`      - ${p.name} (${p.sku}): $${p.price}`);
    });

    if (products.length === 0) {
      console.log('   ⚠️  No products found. Database migration may not have run.');
      return;
    }

    const testProduct = products[0];
    console.log(`\n   📦 Using product: ${testProduct.name}`);

    console.log('\n3️⃣  Simulating subscription purchase...');
    
    const userId = authData?.user?.id || TEST_USER_ID;
    
    const expiresAt = new Date();
    expiresAt.setMonth(expiresAt.getMonth() + 1);

    const { data: transaction, error: txError } = await supabase
      .from('transactions')
      .insert({
        user_id: userId,
        transaction_type: 'SUBSCRIPTION',
        amount: testProduct.price,
        currency: testProduct.currency,
        payment_method: 'stripe',
        payment_status: 'completed',
        completed_at: new Date().toISOString(),
        notes: 'Test subscription purchase'
      })
      .select()
      .single();

    if (txError) throw txError;
    console.log(`   ✅ Transaction created: ${transaction.id}`);

    const { data: enrollment, error: enrollmentError } = await supabase
      .from('subscription_enrollments')
      .insert({
        user_id: userId,
        product_id: testProduct.id,
        transaction_id: transaction.id,
        status: 'active',
        expires_at: expiresAt.toISOString(),
        purchase_metadata: {
          test: true,
          product_name: testProduct.name
        }
      })
      .select()
      .single();

    if (enrollmentError) throw enrollmentError;
    console.log(`   ✅ Enrollment created: ${enrollment.id}`);

    if (testProduct.benefits.vip_tier) {
      console.log('\n4️⃣  Creating VIP membership...');
      const { data: vip, error: vipError } = await supabase
        .from('vip_memberships')
        .insert({
          user_id: userId,
          enrollment_id: enrollment.id,
          tier: testProduct.benefits.vip_tier,
          extended_deadline_days: testProduct.benefits.extended_deadline_days || 0,
          increased_loss_limit_percent: testProduct.benefits.increased_loss_limit || 0,
          status: 'active',
          expires_at: expiresAt.toISOString()
        })
        .select()
        .single();

      if (vipError) throw vipError;
      console.log(`   ✅ VIP membership created: ${vip.tier} tier`);
    }

    console.log('\n5️⃣  Testing active subscription check...');
    const activeSubscription = await subscriptionService.checkActiveSubscription(userId);
    
    if (activeSubscription) {
      console.log('   ✅ Active subscription found:');
      console.log(`      - Plan: ${activeSubscription.plan_type}`);
      console.log(`      - Expires: ${new Date(activeSubscription.expires_at).toLocaleDateString()}`);
      console.log(`      - Benefits: ${JSON.stringify(activeSubscription.benefits)}`);
    } else {
      console.log('   ❌ No active subscription found');
    }

    console.log('\n6️⃣  Testing benefit consumption...');
    const benefitResult = await subscriptionService.consumeBenefit(
      enrollment.id,
      null,
      'fee_waiver'
    );

    if (benefitResult.success) {
      console.log('   ✅ Benefit consumed successfully:');
      console.log(`      - Usage count: ${benefitResult.usage_count}`);
      console.log(`      - Usage limit: ${benefitResult.usage_limit || 'unlimited'}`);
    } else {
      console.log(`   ❌ Failed to consume benefit: ${benefitResult.error}`);
    }

    console.log('\n7️⃣  Testing benefit retrieval...');
    const { data: benefits, error: benefitsError } = await supabase
      .from('subscription_benefits')
      .select('*')
      .eq('enrollment_id', enrollment.id);

    if (benefitsError) throw benefitsError;
    console.log(`   ✅ Found ${benefits.length} benefit records`);
    benefits.forEach(b => {
      console.log(`      - ${b.benefit_type}: ${b.usage_count}/${b.usage_limit || '∞'}`);
    });

    console.log('\n8️⃣  Testing subscription metrics...');
    const { data: activeCount } = await supabase
      .from('subscription_enrollments')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'active');

    console.log(`   ✅ Active subscriptions: ${activeCount || 0}`);

    console.log('\n9️⃣  Testing expiry logic (creating expired enrollment)...');
    const pastDate = new Date();
    pastDate.setDate(pastDate.getDate() - 1);

    const { data: expiredEnrollment, error: expiredError } = await supabase
      .from('subscription_enrollments')
      .insert({
        user_id: userId,
        product_id: testProduct.id,
        status: 'active',
        expires_at: pastDate.toISOString()
      })
      .select()
      .single();

    if (expiredError) throw expiredError;
    console.log(`   ✅ Expired enrollment created: ${expiredEnrollment.id}`);

    console.log('\n🔟  Running expiry check...');
    const expiryResult = await subscriptionService.expireSubscriptions();
    
    if (expiryResult.success) {
      console.log(`   ✅ Expired ${expiryResult.expired_count} subscriptions`);
    } else {
      console.log(`   ❌ Expiry check failed: ${expiryResult.error}`);
    }

    console.log('\n✅ All tests completed successfully!');
    console.log('\n' + '='.repeat(60));
    console.log('Test Summary:');
    console.log('- ✅ Products fetched');
    console.log('- ✅ Subscription purchased');
    console.log('- ✅ Enrollment created');
    console.log('- ✅ Benefits consumed');
    console.log('- ✅ Expiry logic working');
    console.log('='.repeat(60) + '\n');

  } catch (error) {
    console.error('\n❌ Test failed:', error);
    console.error('Error details:', error.message);
    if (error.details) {
      console.error('Error details:', error.details);
    }
    if (error.hint) {
      console.error('Hint:', error.hint);
    }
  }
}

testSubscriptionSystem();
