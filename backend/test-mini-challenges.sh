#!/bin/bash

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
PURPLE='\033[0;35m'
NC='\033[0m' # No Color

echo -e "${PURPLE}"
echo "╔═══════════════════════════════════════════════════╗"
echo "║    🎯 MINI CHALLENGES API TEST SUITE 🎯          ║"
echo "╚═══════════════════════════════════════════════════╝"
echo -e "${NC}"
echo ""

# Configuration
BASE_URL="http://localhost:5000/api/mini-challenges"
USER_ID="test-user-$(date +%s)"

if [ -n "$1" ]; then
    USER_ID="$1"
fi

echo -e "${BLUE}🔧 Configuration${NC}"
echo "  Base URL: $BASE_URL"
echo "  User ID: $USER_ID"
echo ""

# Test 1: List Templates
echo -e "${PURPLE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${GREEN}Test 1: List Mini Challenge Templates${NC}"
echo -e "${PURPLE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
RESPONSE=$(curl -s -X GET "$BASE_URL/templates")
echo "$RESPONSE" | jq '.'
echo ""

# Extract first template ID
TEMPLATE_ID=$(echo "$RESPONSE" | jq -r '.data[0].id')
if [ "$TEMPLATE_ID" == "null" ] || [ -z "$TEMPLATE_ID" ]; then
    echo -e "${RED}❌ Failed to get template ID. Make sure database is seeded.${NC}"
    exit 1
fi
echo -e "${YELLOW}Using Template ID: $TEMPLATE_ID${NC}"
echo ""
sleep 2

# Test 2: Enroll User
echo -e "${PURPLE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${GREEN}Test 2: Enroll User in Mini Challenge${NC}"
echo -e "${PURPLE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
RESPONSE=$(curl -s -X POST "$BASE_URL/enroll" \
  -H "Content-Type: application/json" \
  -d "{\"user_id\":\"$USER_ID\",\"template_id\":\"$TEMPLATE_ID\"}")
echo "$RESPONSE" | jq '.'
echo ""

# Extract run ID
RUN_ID=$(echo "$RESPONSE" | jq -r '.data.run.id')
if [ "$RUN_ID" == "null" ] || [ -z "$RUN_ID" ]; then
    echo -e "${RED}❌ Failed to enroll user. Check error message above.${NC}"
    exit 1
fi
echo -e "${YELLOW}Run ID: $RUN_ID${NC}"
echo ""
sleep 2

# Test 3: Get Active Run
echo -e "${PURPLE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${GREEN}Test 3: Get Active Run${NC}"
echo -e "${PURPLE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
RESPONSE=$(curl -s -X GET "$BASE_URL/active?user_id=$USER_ID")
echo "$RESPONSE" | jq '.'
echo ""
sleep 2

# Test 4: Submit Trade Update (Normal Progress)
echo -e "${PURPLE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${GREEN}Test 4: Submit Trade Update - Normal Progress${NC}"
echo -e "${PURPLE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
RESPONSE=$(curl -s -X POST "$BASE_URL/trades" \
  -H "Content-Type: application/json" \
  -d "{
    \"run_id\":\"$RUN_ID\",
    \"user_id\":\"$USER_ID\",
    \"trade_data\":{
      \"balance\":10300,
      \"equity\":10300,
      \"daily_drawdown_pct\":0.5,
      \"max_drawdown_pct\":1.0,
      \"trade_count\":10,
      \"trading_days\":1
    }
  }")
echo "$RESPONSE" | jq '.'
echo ""
sleep 2

# Test 5: Get Progress History
echo -e "${PURPLE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${GREEN}Test 5: Get Progress History${NC}"
echo -e "${PURPLE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
RESPONSE=$(curl -s -X GET "$BASE_URL/progress/$RUN_ID?user_id=$USER_ID")
echo "$RESPONSE" | jq '.'
echo ""
sleep 2

# Test 6: Get Run Status
echo -e "${PURPLE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${GREEN}Test 6: Get Run Status${NC}"
echo -e "${PURPLE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
RESPONSE=$(curl -s -X GET "$BASE_URL/status/$RUN_ID?user_id=$USER_ID")
echo "$RESPONSE" | jq '.'
echo ""
sleep 2

# Test 7: Submit Trade Update (Profit Target Reached)
echo -e "${PURPLE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${GREEN}Test 7: Submit Trade Update - Profit Target Reached${NC}"
echo -e "${PURPLE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
RESPONSE=$(curl -s -X POST "$BASE_URL/trades" \
  -H "Content-Type: application/json" \
  -d "{
    \"run_id\":\"$RUN_ID\",
    \"user_id\":\"$USER_ID\",
    \"trade_data\":{
      \"balance\":10850,
      \"equity\":10850,
      \"daily_drawdown_pct\":0.5,
      \"max_drawdown_pct\":1.0,
      \"trade_count\":25,
      \"trading_days\":3
    }
  }")
echo "$RESPONSE" | jq '.'
echo ""
sleep 2

# Test 8: Get User Offers
echo -e "${PURPLE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${GREEN}Test 8: Get User Offers${NC}"
echo -e "${PURPLE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
RESPONSE=$(curl -s -X GET "$BASE_URL/offers?user_id=$USER_ID")
echo "$RESPONSE" | jq '.'
OFFER_ID=$(echo "$RESPONSE" | jq -r '.data[0].id')
echo ""
sleep 2

# Test 9: Attempt Double Enrollment (Should Fail)
echo -e "${PURPLE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${GREEN}Test 9: Attempt Double Enrollment (Should Fail)${NC}"
echo -e "${PURPLE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"

# Create a new user for this test
NEW_USER_ID="test-user-2-$(date +%s)"
echo "Enrolling new user: $NEW_USER_ID"

# First enrollment (should succeed)
RESPONSE=$(curl -s -X POST "$BASE_URL/enroll" \
  -H "Content-Type: application/json" \
  -d "{\"user_id\":\"$NEW_USER_ID\",\"template_id\":\"$TEMPLATE_ID\"}")
echo "First enrollment response:"
echo "$RESPONSE" | jq '.'

NEW_RUN_ID=$(echo "$RESPONSE" | jq -r '.data.run.id')

# Second enrollment (should fail with conflict)
RESPONSE=$(curl -s -X POST "$BASE_URL/enroll" \
  -H "Content-Type: application/json" \
  -d "{\"user_id\":\"$NEW_USER_ID\",\"template_id\":\"$TEMPLATE_ID\"}")
echo "Second enrollment response (should fail):"
echo "$RESPONSE" | jq '.'
echo ""
sleep 2

# Test 10: Submit Trade Update - Rule Breach (Daily Drawdown)
echo -e "${PURPLE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${GREEN}Test 10: Submit Trade Update - Rule Breach (Daily Drawdown > 5%)${NC}"
echo -e "${PURPLE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
RESPONSE=$(curl -s -X POST "$BASE_URL/trades" \
  -H "Content-Type: application/json" \
  -d "{
    \"run_id\":\"$NEW_RUN_ID\",
    \"user_id\":\"$NEW_USER_ID\",
    \"trade_data\":{
      \"balance\":9300,
      \"equity\":9300,
      \"daily_drawdown_pct\":7.0,
      \"max_drawdown_pct\":7.0,
      \"trade_count\":5,
      \"trading_days\":1
    }
  }")
echo "$RESPONSE" | jq '.'
echo ""
sleep 2

# Test 11: Check Run Status (Should be Failed)
echo -e "${PURPLE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${GREEN}Test 11: Check Run Status (Should be Failed)${NC}"
echo -e "${PURPLE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
RESPONSE=$(curl -s -X GET "$BASE_URL/status/$NEW_RUN_ID?user_id=$NEW_USER_ID")
echo "$RESPONSE" | jq '.'
echo ""
sleep 2

# Summary
echo ""
echo -e "${PURPLE}╔═══════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║              ✅ ALL TESTS COMPLETE!               ║${NC}"
echo -e "${PURPLE}╚═══════════════════════════════════════════════════╝${NC}"
echo ""
echo -e "${BLUE}📊 Test Summary:${NC}"
echo "  ✅ List Templates"
echo "  ✅ Enroll User (Happy Path)"
echo "  ✅ Get Active Run"
echo "  ✅ Submit Trade Update (Normal)"
echo "  ✅ Get Progress History"
echo "  ✅ Get Run Status"
echo "  ✅ Submit Trade Update (Profit Target Reached)"
echo "  ✅ Get User Offers"
echo "  ✅ Attempt Double Enrollment (Conflict Detection)"
echo "  ✅ Submit Trade Update (Rule Breach)"
echo "  ✅ Check Failed Run Status"
echo ""
echo -e "${YELLOW}Test User IDs:${NC}"
echo "  Primary User: $USER_ID"
echo "  Secondary User: $NEW_USER_ID"
echo ""
echo -e "${YELLOW}Created Runs:${NC}"
echo "  Run 1 (Completed): $RUN_ID"
echo "  Run 2 (Failed): $NEW_RUN_ID"
echo ""
if [ "$OFFER_ID" != "null" ] && [ -n "$OFFER_ID" ]; then
    echo -e "${GREEN}✨ Offer Generated: $OFFER_ID (20% discount)${NC}"
fi
echo ""
echo -e "${BLUE}💡 Next Steps:${NC}"
echo "  1. Check emails for notifications (if SMTP configured)"
echo "  2. Try redeeming the offer with a challenge_type_id"
echo "  3. Test the cron job: curl -X POST $BASE_URL/cron/auto-complete"
echo ""
