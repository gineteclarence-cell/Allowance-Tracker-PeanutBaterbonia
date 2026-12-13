export interface SmsDispatchInput {
  to: string;
  message: string;
}

export interface SmsDispatchResult {
  success: boolean;
  deliveryMode: 'Live' | 'Simulated';
  status: 'DeliveredLive' | 'Simulated' | 'Failed';
  providerResponse: string;
}

export function isSmsGatewayConfigured(): boolean {
  return Boolean(
    process.env.SMS_PROVIDER_URL?.trim() && process.env.SMS_PROVIDER_API_KEY?.trim()
  );
}

/**
 * SMS Gateway Adapter.
 * Uses real HTTP SMS gateway when SMS_PROVIDER_URL & SMS_PROVIDER_API_KEY are set.
 * Otherwise operates in transparent Development Simulation Mode (never falsely claims carrier delivery).
 */
export async function sendSmsViaGateway(input: SmsDispatchInput): Promise<SmsDispatchResult> {
  const recipient = input.to.trim();
  if (!recipient) {
    return {
      success: false,
      deliveryMode: isSmsGatewayConfigured() ? 'Live' : 'Simulated',
      status: 'Failed',
      providerResponse: 'Missing student mobile number. Update phone number in Account Settings.',
    };
  }

  if (!isSmsGatewayConfigured()) {
    return {
      success: true,
      deliveryMode: 'Simulated',
      status: 'Simulated',
      providerResponse:
        'Development Simulation Mode: SMS gateway credentials (SMS_PROVIDER_URL, SMS_PROVIDER_API_KEY) are not configured. Notification logged for demonstration without external carrier dispatch.',
    };
  }

  const providerUrl = process.env.SMS_PROVIDER_URL!.trim();
  const apiKey = process.env.SMS_PROVIDER_API_KEY!.trim();
  const senderId = process.env.SMS_SENDER_ID?.trim() || 'PadalaTrack';

  try {
    const response = await fetch(providerUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        apikey: apiKey,
        number: recipient,
        message: input.message,
        sendername: senderId,
      }),
    });

    const bodyText = await response.text();
    if (!response.ok) {
      return {
        success: false,
        deliveryMode: 'Live',
        status: 'Failed',
        providerResponse: `Gateway HTTP ${response.status}: ${bodyText.slice(0, 300)}`,
      };
    }

    return {
      success: true,
      deliveryMode: 'Live',
      status: 'DeliveredLive',
      providerResponse: `Gateway HTTP ${response.status}: ${bodyText.slice(0, 300)}`,
    };
  } catch (err) {
    return {
      success: false,
      deliveryMode: 'Live',
      status: 'Failed',
      providerResponse:
        err instanceof Error ? `Network error: ${err.message}` : 'Unknown SMS gateway error',
    };
  }
}
