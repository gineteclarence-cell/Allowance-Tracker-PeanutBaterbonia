export interface MessengerInvitationPayload {
  recipientContact: string;
  recipientPsid?: string | null;
  studentName: string;
  parentName: string;
  detailLevel: string;
  invitationUrl: string;
}

export interface MessengerSummaryPayload {
  recipientContact: string;
  recipientPsid?: string | null;
  text: string;
}

export interface MessengerDispatchResult {
  success: boolean;
  deliveryMode: 'Live' | 'Simulated';
  status: 'DeliveredLive' | 'Simulated' | 'Failed';
  providerResponse: string;
}

export function isMessengerConfigured(): boolean {
  return Boolean(process.env.MESSENGER_PAGE_ACCESS_TOKEN?.trim());
}

/**
 * Meta Messenger Platform Adapter.
 * Uses Graph API Send endpoint when MESSENGER_PAGE_ACCESS_TOKEN and recipient PSID are available.
 * Otherwise operates in Development Simulation Mode and returns a verifiable invitation action link.
 */
export async function sendMessengerInvitation(
  payload: MessengerInvitationPayload
): Promise<MessengerDispatchResult> {
  const text =
    `Hi ${payload.parentName}, ${payload.studentName} invited you to receive weekly allowance summaries (${
      payload.detailLevel === 'FullTransactions' ? 'Full Transactions' : 'Totals Only'
    }). Accept or decline here: ${payload.invitationUrl}`;

  if (!isMessengerConfigured() || !payload.recipientPsid) {
    return {
      success: true,
      deliveryMode: 'Simulated',
      status: 'Simulated',
      providerResponse: !isMessengerConfigured()
        ? 'Development Simulation Mode: MESSENGER_PAGE_ACCESS_TOKEN is not configured. Use the Parent Acceptance Link to simulate the parent Messenger response.'
        : 'Development Simulation Mode: Parent Messenger PSID not yet linked via webhook. Use the Parent Acceptance Link to capture consent acceptance.',
    };
  }

  return sendGraphMessage(payload.recipientPsid, text);
}

export async function sendMessengerWeeklySummary(
  payload: MessengerSummaryPayload
): Promise<MessengerDispatchResult> {
  if (!isMessengerConfigured() || !payload.recipientPsid) {
    return {
      success: true,
      deliveryMode: 'Simulated',
      status: 'Simulated',
      providerResponse: !isMessengerConfigured()
        ? 'Development Simulation Mode: MESSENGER_PAGE_ACCESS_TOKEN is not configured. Weekly summary logged and previewable in Weekly Reports.'
        : 'Development Simulation Mode: Parent PSID unavailable for Graph API dispatch; simulated delivery recorded.',
    };
  }

  return sendGraphMessage(payload.recipientPsid, payload.text);
}

async function sendGraphMessage(
  psid: string,
  text: string
): Promise<MessengerDispatchResult> {
  const token = process.env.MESSENGER_PAGE_ACCESS_TOKEN!.trim();
  const url = `https://graph.facebook.com/v20.0/me/messages?access_token=${encodeURIComponent(token)}`;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messaging_type: 'MESSAGE_TAG',
        tag: 'ACCOUNT_UPDATE',
        recipient: { id: psid },
        message: { text },
      }),
    });

    const bodyText = await response.text();
    if (!response.ok) {
      return {
        success: false,
        deliveryMode: 'Live',
        status: 'Failed',
        providerResponse: `Messenger Graph HTTP ${response.status}: ${bodyText.slice(0, 300)}`,
      };
    }

    return {
      success: true,
      deliveryMode: 'Live',
      status: 'DeliveredLive',
      providerResponse: `Messenger Graph HTTP ${response.status}: ${bodyText.slice(0, 300)}`,
    };
  } catch (err) {
    return {
      success: false,
      deliveryMode: 'Live',
      status: 'Failed',
      providerResponse:
        err instanceof Error ? `Network error: ${err.message}` : 'Unknown Messenger API error',
    };
  }
}
