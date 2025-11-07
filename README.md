# Payment-Gated Calendly Booking Widget

A lightweight, self-contained JavaScript widget that gates Calendly bookings behind Solana/USDC payments verified via [forohtoo](https://github.com/brojonat/forohtoo).

## Features

- ✅ **Simple Integration**: Single `<div>` with data attributes
- ✅ **No Framework Required**: Vanilla JavaScript
- ✅ **Real-time Monitoring**: SSE-based transaction detection via forohtoo
- ✅ **QR Code Payments**: Solana Pay URI with automatic QR generation
- ✅ **Secure Validation**: Client-side transaction matching with booking IDs
- ✅ **Responsive Design**: Mobile-friendly UI
- ✅ **Error Handling**: Timeout detection, reconnection logic, and user-friendly error messages
- ✅ **Modern UI**: Clean, professional design with smooth animations

## Quick Start

1. **Include the widget files in your HTML:**

```html
<!DOCTYPE html>
<html>
<head>
  <link rel="stylesheet" href="payment-booking-widget.css">
  <script src="https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"></script>
  <script src="https://assets.calendly.com/assets/external/widget.js"></script>
</head>
<body>
  <div id="payment-booking-widget"
       data-forohtoo-server="https://your-forohtoo-server.com"
       data-wallet-address="YourSolanaWalletAddress"
       data-payment-amount-usdc="10"
       data-payment-network="mainnet"
       data-calendly-url="https://calendly.com/yourname/30min"
       data-booking-title="30 Minute Consultation">
  </div>

  <script src="payment-booking-widget.js"></script>
</body>
</html>
```

2. **Configure your forohtoo server** (see [Configuration](#configuration))

3. **Test with devnet** before going to production

## Installation

### Option 1: Direct Download

Copy these files to your web server:
```bash
payment-booking-widget.js
payment-booking-widget.css
```

### Option 2: CDN (if hosted)

```html
<link rel="stylesheet" href="https://your-cdn.com/payment-booking-widget.css">
<script src="https://your-cdn.com/payment-booking-widget.js"></script>
```

## Configuration

### Required Configuration

| Attribute | Type | Description |
|-----------|------|-------------|
| `data-forohtoo-server` | URL | Base URL of your forohtoo HTTP server |
| `data-wallet-address` | string | Your Solana wallet address for receiving payments |
| `data-payment-amount-usdc` | number | Payment amount in USDC (e.g., 10.00) |
| `data-payment-network` | string | Solana network: "mainnet" or "devnet" |
| `data-calendly-url` | URL | Your Calendly scheduling link |

### Optional Configuration

| Attribute | Type | Default | Description |
|-----------|------|---------|-------------|
| `data-booking-title` | string | "Book a Session" | Title displayed to user |
| `data-booking-description` | string | "" | Description text |
| `data-timeout-seconds` | number | 900 | Payment timeout in seconds (15 minutes) |

### Example Configuration

```html
<div id="payment-booking-widget"
     data-forohtoo-server="https://payments.example.com"
     data-wallet-address="DYw8jCTfwHNRJhhmFcbXvVDTqWMEVFBX6ZKUmG5CNSKK"
     data-payment-amount-usdc="25"
     data-payment-network="mainnet"
     data-calendly-url="https://calendly.com/yourname/consultation"
     data-booking-title="Strategy Consultation"
     data-booking-description="60-minute strategy session"
     data-timeout-seconds="600">
</div>
```

## Usage

### Auto-initialization

The widget automatically initializes when the page loads if an element with `id="payment-booking-widget"` exists:

```html
<div id="payment-booking-widget" data-forohtoo-server="..." ...></div>
<script src="payment-booking-widget.js"></script>
```

### Manual Initialization

You can also initialize the widget programmatically:

```javascript
const widget = PaymentBookingWidget.init('#payment-booking-widget', {
  forohtooServer: 'https://your-forohtoo-server.com',
  walletAddress: 'YourSolanaWalletAddress',
  paymentAmountUSDC: 10,
  paymentNetwork: 'mainnet',
  calendlyUrl: 'https://calendly.com/yourname/30min',
  bookingTitle: '30 Minute Consultation',
  bookingDescription: 'One-on-one consultation call',
  timeoutSeconds: 900,
  allowOverpayment: false
});

// Cleanup when done
// widget.destroy();
```

### Multiple Widgets

You can have multiple widgets on the same page:

```javascript
// Widget 1: Quick call
PaymentBookingWidget.init('#widget-quick', {
  paymentAmountUSDC: 10,
  calendlyUrl: 'https://calendly.com/yourname/15min',
  // ... other config
});

// Widget 2: Extended session
PaymentBookingWidget.init('#widget-extended', {
  paymentAmountUSDC: 50,
  calendlyUrl: 'https://calendly.com/yourname/60min',
  // ... other config
});
```

## Payment Flow

1. **Visitor lands on booking page**: Sees price and description
2. **Widget generates payment request**: Creates unique booking ID and QR code
3. **Visitor scans QR code**: Sends USDC payment with booking ID in memo
4. **Widget monitors via SSE**: Connects to forohtoo's transaction stream
5. **Payment detected**: Widget validates amount and booking ID
6. **Calendly unlocked**: Booking interface is revealed

## Testing

### Devnet Testing

1. **Configure for devnet:**
```html
data-payment-network="devnet"
data-payment-amount-usdc="0.1"
```

2. **Get devnet USDC:**
   - Use Solana devnet faucet: `solana airdrop 1`
   - Get devnet USDC from test token faucet

3. **Register wallet in forohtoo:**
```bash
# Register your devnet wallet
curl -X POST https://your-forohtoo-server.com/api/v1/wallets \
  -H "Content-Type: application/json" \
  -d '{"address": "YourDevnetWallet", "network": "devnet"}'
```

4. **Test payment:**
   - Open example.html in browser
   - Scan QR code with Phantom/Solflare (devnet mode)
   - Send payment
   - Verify widget unlocks Calendly

### Mainnet Testing

**⚠️ Use small amounts for initial testing**

1. Configure for mainnet with minimal amount (0.01 USDC)
2. Complete end-to-end flow
3. Verify transaction on [Solscan](https://solscan.io)

### Browser Console

The widget logs detailed information to the console:

```javascript
// Check widget state
PaymentBookingWidget.STATES
// { INIT: 'init', PAYMENT_PENDING: 'pending', ... }

// Enable verbose logging
localStorage.setItem('pbw_debug', 'true');
```

## Forohtoo Server Setup

### Prerequisites

1. **Running forohtoo instance**: See [forohtoo documentation](https://github.com/brojonat/forohtoo)
2. **Registered wallet**: Your wallet must be registered in forohtoo
3. **CORS configuration**: Server must allow requests from your domain

### CORS Configuration

Add your domain to forohtoo's CORS allowlist:

```go
// Example forohtoo CORS middleware
corsMiddleware := func(next http.Handler) http.Handler {
    return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
        origin := r.Header.Get("Origin")

        allowedOrigins := []string{
            "https://yourdomain.com",
            "https://www.yourdomain.com",
        }

        for _, allowed := range allowedOrigins {
            if origin == allowed {
                w.Header().Set("Access-Control-Allow-Origin", origin)
                w.Header().Set("Access-Control-Allow-Methods", "GET, OPTIONS")
                w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
                break
            }
        }

        if r.Method == "OPTIONS" {
            w.WriteHeader(http.StatusOK)
            return
        }

        next.ServeHTTP(w, r)
    })
}
```

## Deployment

### Production Checklist

- [ ] Update to mainnet configuration
- [ ] Configure production forohtoo server URL
- [ ] Set appropriate payment amounts
- [ ] Enable CORS for your domain
- [ ] Test complete payment flow
- [ ] Monitor error logs
- [ ] Set up analytics (optional)

### File Deployment

```bash
# Copy files to web server
scp payment-booking-widget.{js,css} user@server:/var/www/html/

# Or upload via FTP/SFTP to your hosting provider
```

### CDN Deployment

For better performance, serve files via CDN:

```html
<link rel="stylesheet" href="https://cdn.yoursite.com/widgets/payment-booking-widget.css">
<script src="https://cdn.yoursite.com/widgets/payment-booking-widget.js"></script>
```

## Troubleshooting

### Widget doesn't initialize

- Check browser console for errors
- Verify all required data attributes are set
- Ensure scripts are loaded in correct order
- Confirm container element has `id="payment-booking-widget"`

### QR code not displaying

- Verify QRCode library is loaded: `typeof QRCode !== 'undefined'`
- Check for JavaScript errors in console
- Ensure network requests are not blocked

### Payment not detected

- Verify forohtoo server is running and accessible
- Check CORS configuration on forohtoo server
- Ensure wallet is registered in forohtoo
- Verify payment amount matches exactly (or use `allowOverpayment: true`)
- Check that memo includes correct booking ID
- Look for SSE connection errors in Network tab

### SSE connection fails

- Check forohtoo server accessibility: `curl https://your-server.com/api/v1/health`
- Verify CORS headers in Network tab
- Check browser console for connection errors
- Try accessing SSE endpoint directly: `/api/v1/stream/transactions/{wallet}`

### Calendly widget doesn't show

- Verify Calendly script is loaded
- Check Calendly URL is correct and accessible
- Look for iframe or Calendly errors in console
- Test Calendly URL directly in browser

## Browser Compatibility

### Supported Browsers

- ✅ Chrome/Edge 90+ (Chromium)
- ✅ Firefox 88+
- ✅ Safari 15+
- ✅ iOS Safari 15+
- ✅ Chrome Mobile

### Required Browser Features

- **EventSource API** (SSE): Supported in all modern browsers
- **crypto.randomUUID()**: Modern browsers (widget includes polyfill fallback)
- **Fetch API**: For future enhancements

### Polyfills

The widget includes fallback for `crypto.randomUUID()`. For older browser support, add:

```html
<!-- Polyfill for older browsers -->
<script src="https://cdn.jsdelivr.net/npm/core-js-bundle@3/minified.js"></script>
```

## Security Considerations

### Client-side Validation

The widget performs defense-in-depth validation:
- ✅ Booking ID matching
- ✅ Amount verification
- ✅ Memo format validation
- ✅ Timestamp checking

### Server-side Validation (Recommended)

For production use, implement server-side validation:

```javascript
// Example: Track booking IDs server-side
app.post('/api/booking/verify', async (req, res) => {
  const { bookingId, transactionSignature } = req.body;

  // 1. Verify booking ID hasn't been used
  const exists = await db.bookings.findOne({ bookingId });
  if (exists) {
    return res.status(400).json({ error: 'Booking ID already used' });
  }

  // 2. Verify transaction on-chain
  const txn = await solanaConnection.getTransaction(transactionSignature);
  // ... validate amount, memo, recipient

  // 3. Mark booking ID as used
  await db.bookings.create({ bookingId, signature, createdAt: new Date() });

  res.json({ valid: true });
});
```

### Attack Mitigations

| Attack | Mitigation |
|--------|------------|
| Payment reuse | Unique booking IDs + server-side tracking |
| Race conditions | First-match wins (client), atomic DB ops (server) |
| Front-running | UUID v4 (2^122 space) + short expiry |
| Underpayment | Exact amount checking |
| SSE hijacking | Public wallet = acceptable (booking IDs unguessable) |

## Dependencies

### JavaScript Libraries

- **[qrcodejs](https://davidshimjs.github.io/qrcodejs/)** (~5KB) - QR code generation
  - CDN: `https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js`
  - Alternatives: qrcode-generator, qr.js

### External Services

- **forohtoo** - Solana transaction monitoring (required)
- **Calendly** - Booking/scheduling (required)

### Browser APIs

- **EventSource** - Server-Sent Events (SSE)
- **crypto.randomUUID()** - UUID generation (with fallback)

## Project Structure

```
payment-booking-widget/
├── payment-booking-widget.js    # Widget logic (~500 lines)
├── payment-booking-widget.css   # Styles (~400 lines)
├── example.html                 # Usage example
├── README.md                    # This file
└── PAYMENT_WIDGET_SPEC.md      # Technical specification
```

## Examples

### Basic Example

See [example.html](example.html) for a complete working example.

### Custom Styling

Override CSS variables to customize appearance:

```css
:root {
  --pbw-primary-color: #your-brand-color;
  --pbw-border-radius: 16px;
  --pbw-font-family: 'Your Font', sans-serif;
}
```

### Event Handling (Future Enhancement)

```javascript
// Future: Custom event listeners
widget.on('payment-received', (transaction) => {
  console.log('Payment received:', transaction);
  // Send to analytics, etc.
});

widget.on('error', (error) => {
  console.error('Widget error:', error);
  // Custom error handling
});
```

## FAQ

**Q: Can I use multiple currencies?**
A: Currently only USDC is supported. Add support for other SPL tokens by modifying the `USDC_MINT` constant.

**Q: Does it work on mobile?**
A: Yes! The widget is fully responsive. Mobile wallets can scan the QR code directly.

**Q: What happens if payment expires?**
A: The widget shows an error message with a retry button to generate a new payment request.

**Q: Can I customize the UI?**
A: Yes, modify the CSS file or override CSS variables. The HTML structure is also customizable.

**Q: Is it secure?**
A: The widget provides client-side validation. For production, implement server-side verification to prevent replay attacks.

**Q: Does it require a backend?**
A: Only forohtoo is required (for transaction monitoring). No other backend needed for basic operation.

## License

MIT License - feel free to use in your projects.

## Support

- **Issues**: Report bugs on the GitHub repository
- **Documentation**: See [PAYMENT_WIDGET_SPEC.md](PAYMENT_WIDGET_SPEC.md) for technical details
- **forohtoo**: See [forohtoo repository](https://github.com/brojonat/forohtoo)

## Credits

Built for use with [forohtoo](https://github.com/brojonat/forohtoo) - Solana transaction monitoring via SSE.

---

**Ready to accept crypto payments for your bookings?** 🚀

Get started by copying the files to your web server and updating the configuration in [example.html](example.html).
