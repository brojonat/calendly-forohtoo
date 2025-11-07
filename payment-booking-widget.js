/**
 * Payment-Gated Calendly Booking Widget
 *
 * A lightweight vanilla JavaScript widget that gates Calendly bookings behind
 * Solana/USDC payments verified via forohtoo's SSE API.
 *
 * @version 1.0.0
 * @license MIT
 */

(function() {
  'use strict';

  // ============================================================================
  // Constants
  // ============================================================================

  const STATES = {
    INIT: 'init',
    PAYMENT_PENDING: 'pending',
    PAYMENT_CONFIRMED: 'confirmed',
    BOOKING_ACTIVE: 'booking',
    ERROR: 'error',
    EXPIRED: 'expired'
  };

  // USDC mint addresses
  const USDC_MINT = {
    mainnet: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
    devnet: '4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU'
  };

  const DEFAULT_TIMEOUT_SECONDS = 900; // 15 minutes
  const MAX_RECONNECT_ATTEMPTS = 3;

  // ============================================================================
  // Transaction Matching
  // ============================================================================

  /**
   * Creates a matcher function to validate payment transactions
   * @param {string} bookingId - Expected booking ID in memo
   * @param {number} expectedAmountLamports - Expected payment amount in lamports
   * @param {boolean} allowOverpayment - Whether to accept overpayments
   * @returns {Function} Matcher function
   */
  function createPaymentMatcher(bookingId, expectedAmountLamports, allowOverpayment = false) {
    return function(txn) {
      // 1. Check amount
      const amountMatches = allowOverpayment
        ? txn.amount >= expectedAmountLamports
        : txn.amount === expectedAmountLamports;

      if (!amountMatches) {
        console.log('Amount mismatch:', txn.amount, 'expected:', expectedAmountLamports);
        return false;
      }

      // 2. Parse memo as JSON
      let memo;
      try {
        memo = JSON.parse(txn.memo || '{}');
      } catch (e) {
        console.log('Failed to parse memo as JSON:', txn.memo);
        return false;
      }

      // 3. Check booking_id in memo
      if (memo.booking_id !== bookingId) {
        console.log('Booking ID mismatch:', memo.booking_id, 'expected:', bookingId);
        return false;
      }

      console.log('Payment matched successfully!');
      return true;
    };
  }

  // ============================================================================
  // Payment Monitor (SSE Connection)
  // ============================================================================

  class PaymentMonitor {
    constructor(forohtooServer, walletAddress, matcher) {
      this.serverUrl = forohtooServer;
      this.walletAddress = walletAddress;
      this.matcher = matcher;
      this.eventSource = null;
    }

    /**
     * Wait for a payment matching the criteria
     * @param {number} timeoutMs - Timeout in milliseconds
     * @returns {Promise<Object>} Resolves with transaction data
     */
    async waitForPayment(timeoutMs) {
      return new Promise((resolve, reject) => {
        const streamUrl = `${this.serverUrl}/api/v1/stream/transactions/${this.walletAddress}`;

        console.log('Connecting to payment stream:', streamUrl);
        this.eventSource = new EventSource(streamUrl);

        const timeout = setTimeout(() => {
          console.log('Payment timeout reached');
          this.stop();
          reject(new Error('Payment timeout'));
        }, timeoutMs);

        this.eventSource.addEventListener('connected', (e) => {
          console.log('Connected to payment stream:', e.data);
          try {
            const data = JSON.parse(e.data);
            console.log('Stream info:', data);
          } catch (err) {
            console.log('Could not parse connected event data');
          }
        });

        this.eventSource.addEventListener('transaction', (e) => {
          console.log('Received transaction event:', e.data);
          try {
            const txn = JSON.parse(e.data);
            console.log('Checking transaction:', txn);

            if (this.matcher(txn)) {
              console.log('Transaction matched! Payment confirmed.');
              clearTimeout(timeout);
              this.stop();
              resolve(txn);
            }
          } catch (err) {
            console.error('Error parsing transaction event:', err);
          }
        });

        this.eventSource.onerror = (err) => {
          console.error('SSE connection error:', err);
          clearTimeout(timeout);
          this.stop();
          reject(new Error('SSE connection error'));
        };
      });
    }

    stop() {
      if (this.eventSource) {
        console.log('Closing SSE connection');
        this.eventSource.close();
        this.eventSource = null;
      }
    }
  }

  // ============================================================================
  // Booking UI
  // ============================================================================

  class BookingUI {
    constructor(container, config) {
      this.container = container;
      this.config = config;
      this.qrCodeElement = null;
      this.countdownInterval = null;
    }

    /**
     * Initialize the UI structure
     */
    initializeUI() {
      this.container.innerHTML = `
        <div class="pbw-container">
          <div class="pbw-header">
            <h2 class="pbw-title">${this.config.bookingTitle || 'Book a Session'}</h2>
            <p class="pbw-description">${this.config.bookingDescription || ''}</p>
          </div>

          <div class="pbw-payment-section" id="pbw-payment-section">
            <div class="pbw-payment-info">
              <div class="pbw-price">
                <span class="pbw-price-amount">${this.config.paymentAmountUSDC}</span>
                <span class="pbw-price-currency">USDC</span>
              </div>
              <p class="pbw-payment-instructions">
                Scan the QR code with your Solana wallet to complete payment
              </p>
            </div>

            <div class="pbw-qr-container" id="pbw-qr-container">
              <div class="pbw-qr-code" id="pbw-qr-code"></div>
            </div>

            <div class="pbw-payment-details">
              <div class="pbw-detail-row">
                <span class="pbw-detail-label">Wallet:</span>
                <span class="pbw-detail-value pbw-wallet-address">${this.formatAddress(this.config.walletAddress)}</span>
              </div>
              <div class="pbw-detail-row">
                <span class="pbw-detail-label">Amount:</span>
                <span class="pbw-detail-value">${this.config.paymentAmountUSDC} USDC</span>
              </div>
              <div class="pbw-detail-row">
                <span class="pbw-detail-label">Network:</span>
                <span class="pbw-detail-value">${this.config.paymentNetwork}</span>
              </div>
            </div>

            <div class="pbw-status" id="pbw-status">
              <div class="pbw-status-icon">⏳</div>
              <div class="pbw-status-text">Waiting for payment...</div>
              <div class="pbw-countdown" id="pbw-countdown"></div>
            </div>
          </div>

          <div class="pbw-success-section" id="pbw-success-section" style="display: none;">
            <div class="pbw-success-icon">✓</div>
            <h3 class="pbw-success-title">Payment Confirmed!</h3>
            <p class="pbw-success-message">You can now book your session below.</p>
          </div>

          <div class="pbw-error-section" id="pbw-error-section" style="display: none;">
            <div class="pbw-error-icon">✕</div>
            <h3 class="pbw-error-title">Payment Error</h3>
            <p class="pbw-error-message" id="pbw-error-message"></p>
            <button class="pbw-retry-button" id="pbw-retry-button">Try Again</button>
          </div>

          <div class="pbw-calendly-section" id="pbw-calendly-section" style="display: none;">
            <div id="pbw-calendly-container"></div>
          </div>
        </div>
      `;
    }

    /**
     * Show the payment pending UI with QR code
     * @param {Object} paymentRequest - Payment request details
     */
    showPaymentPending(paymentRequest) {
      const paymentSection = document.getElementById('pbw-payment-section');
      const successSection = document.getElementById('pbw-success-section');
      const errorSection = document.getElementById('pbw-error-section');
      const calendlySection = document.getElementById('pbw-calendly-section');

      paymentSection.style.display = 'block';
      successSection.style.display = 'none';
      errorSection.style.display = 'none';
      calendlySection.style.display = 'none';

      this.generateQRCode(paymentRequest);
      this.startCountdown(paymentRequest.expires_at);
    }

    /**
     * Generate and display QR code
     * @param {Object} paymentRequest - Payment request details
     */
    generateQRCode(paymentRequest) {
      const qrCodeContainer = document.getElementById('pbw-qr-code');
      qrCodeContainer.innerHTML = '';

      // Build Solana Pay URI
      const solanaPayURI = this.buildSolanaPayURI(paymentRequest);
      console.log('Solana Pay URI:', solanaPayURI);

      // Generate QR code using qrcodejs library
      if (typeof QRCode !== 'undefined') {
        new QRCode(qrCodeContainer, {
          text: solanaPayURI,
          width: 256,
          height: 256,
          colorDark: '#000000',
          colorLight: '#ffffff',
          correctLevel: QRCode.CorrectLevel.M
        });
      } else {
        // Fallback if QRCode library not loaded
        qrCodeContainer.innerHTML = `
          <div class="pbw-qr-fallback">
            <p>QR code library not loaded</p>
            <p>Payment URI: <code>${solanaPayURI}</code></p>
          </div>
        `;
      }
    }

    /**
     * Build Solana Pay URI
     * @param {Object} paymentRequest - Payment request details
     * @returns {string} Solana Pay URI
     */
    buildSolanaPayURI(paymentRequest) {
      const params = new URLSearchParams({
        amount: paymentRequest.amount_usdc.toString(),
        'spl-token': paymentRequest.token_mint,
        memo: paymentRequest.memo,
        label: this.config.bookingTitle || 'Calendly Booking',
        message: `Pay ${paymentRequest.amount_usdc} USDC to book your session`
      });

      return `solana:${paymentRequest.wallet_address}?${params.toString()}`;
    }

    /**
     * Start countdown timer
     * @param {number} expiresAt - Expiry timestamp
     */
    startCountdown(expiresAt) {
      const countdownElement = document.getElementById('pbw-countdown');

      const updateCountdown = () => {
        const remaining = expiresAt - Date.now();

        if (remaining <= 0) {
          countdownElement.textContent = 'Expired';
          if (this.countdownInterval) {
            clearInterval(this.countdownInterval);
          }
          return;
        }

        const minutes = Math.floor(remaining / 60000);
        const seconds = Math.floor((remaining % 60000) / 1000);
        countdownElement.textContent = `Time remaining: ${minutes}:${seconds.toString().padStart(2, '0')}`;
      };

      updateCountdown();
      this.countdownInterval = setInterval(updateCountdown, 1000);
    }

    /**
     * Show payment success and reveal Calendly
     * @param {Object} transaction - Transaction details
     */
    showPaymentSuccess(transaction) {
      if (this.countdownInterval) {
        clearInterval(this.countdownInterval);
      }

      const paymentSection = document.getElementById('pbw-payment-section');
      const successSection = document.getElementById('pbw-success-section');
      const calendlySection = document.getElementById('pbw-calendly-section');

      paymentSection.style.display = 'none';
      successSection.style.display = 'block';
      calendlySection.style.display = 'block';

      this.showCalendly();
    }

    /**
     * Show Calendly widget
     */
    showCalendly() {
      const calendlyContainer = document.getElementById('pbw-calendly-container');

      // Option 1: Use Calendly inline widget if available
      if (typeof Calendly !== 'undefined' && Calendly.initInlineWidget) {
        Calendly.initInlineWidget({
          url: this.config.calendlyUrl,
          parentElement: calendlyContainer
        });
      } else {
        // Option 2: Direct iframe embed
        const iframe = document.createElement('iframe');
        iframe.src = this.config.calendlyUrl;
        iframe.width = '100%';
        iframe.height = '700px';
        iframe.frameBorder = '0';
        iframe.style.minWidth = '320px';
        calendlyContainer.appendChild(iframe);
      }
    }

    /**
     * Show error message
     * @param {string} message - Error message
     * @param {Function} retryCallback - Retry callback function
     */
    showError(message, retryCallback) {
      if (this.countdownInterval) {
        clearInterval(this.countdownInterval);
      }

      const paymentSection = document.getElementById('pbw-payment-section');
      const errorSection = document.getElementById('pbw-error-section');
      const errorMessage = document.getElementById('pbw-error-message');
      const retryButton = document.getElementById('pbw-retry-button');

      paymentSection.style.display = 'none';
      errorSection.style.display = 'block';
      errorMessage.textContent = message;

      if (retryCallback) {
        retryButton.style.display = 'block';
        retryButton.onclick = retryCallback;
      } else {
        retryButton.style.display = 'none';
      }
    }

    /**
     * Format wallet address for display
     * @param {string} address - Wallet address
     * @returns {string} Formatted address
     */
    formatAddress(address) {
      if (address.length <= 16) return address;
      return `${address.slice(0, 8)}...${address.slice(-8)}`;
    }

    /**
     * Cleanup
     */
    destroy() {
      if (this.countdownInterval) {
        clearInterval(this.countdownInterval);
      }
    }
  }

  // ============================================================================
  // Main Widget Controller
  // ============================================================================

  class PaymentBookingWidget {
    constructor(element, options = {}) {
      this.element = element;
      this.config = this.parseConfig(element, options);
      this.state = STATES.INIT;
      this.bookingId = null;
      this.paymentRequest = null;
      this.monitor = null;
      this.ui = null;
      this.reconnectAttempts = 0;
    }

    /**
     * Parse configuration from data attributes and options
     * @param {HTMLElement} element - Container element
     * @param {Object} options - Options object
     * @returns {Object} Configuration
     */
    parseConfig(element, options) {
      const dataset = element.dataset;

      return {
        forohtooServer: options.forohtooServer || dataset.forohtooServer,
        walletAddress: options.walletAddress || dataset.walletAddress,
        paymentAmountUSDC: parseFloat(options.paymentAmountUSDC || dataset.paymentAmountUsdc),
        paymentNetwork: options.paymentNetwork || dataset.paymentNetwork || 'mainnet',
        calendlyUrl: options.calendlyUrl || dataset.calendlyUrl,
        bookingTitle: options.bookingTitle || dataset.bookingTitle || 'Book a Session',
        bookingDescription: options.bookingDescription || dataset.bookingDescription || '',
        timeoutSeconds: parseInt(options.timeoutSeconds || dataset.timeoutSeconds || DEFAULT_TIMEOUT_SECONDS),
        allowOverpayment: options.allowOverpayment !== undefined ? options.allowOverpayment : false
      };
    }

    /**
     * Validate configuration
     * @throws {Error} If configuration is invalid
     */
    validateConfig() {
      const required = ['forohtooServer', 'walletAddress', 'paymentAmountUSDC', 'calendlyUrl'];

      for (const field of required) {
        if (!this.config[field]) {
          throw new Error(`Missing required configuration: ${field}`);
        }
      }

      if (this.config.paymentAmountUSDC <= 0) {
        throw new Error('Payment amount must be greater than 0');
      }

      if (!['mainnet', 'devnet'].includes(this.config.paymentNetwork)) {
        throw new Error('Payment network must be "mainnet" or "devnet"');
      }
    }

    /**
     * Initialize the widget
     */
    async init() {
      try {
        console.log('Initializing Payment Booking Widget');
        console.log('Configuration:', this.config);

        this.validateConfig();

        // Initialize UI
        this.ui = new BookingUI(this.element, this.config);
        this.ui.initializeUI();

        // Start payment flow
        await this.startPaymentFlow();
      } catch (error) {
        console.error('Initialization error:', error);
        this.handleError(error);
      }
    }

    /**
     * Start the payment flow
     */
    async startPaymentFlow() {
      try {
        // Generate payment request
        this.bookingId = this.generateBookingId();
        this.paymentRequest = this.generatePaymentRequest();

        console.log('Payment request generated:', this.paymentRequest);

        // Show payment UI
        this.state = STATES.PAYMENT_PENDING;
        this.ui.showPaymentPending(this.paymentRequest);

        // Create payment matcher
        const matcher = createPaymentMatcher(
          this.bookingId,
          this.paymentRequest.amount_lamports,
          this.config.allowOverpayment
        );

        // Start monitoring for payment
        this.monitor = new PaymentMonitor(
          this.config.forohtooServer,
          this.config.walletAddress,
          matcher
        );

        const timeoutMs = this.config.timeoutSeconds * 1000;
        const transaction = await this.monitor.waitForPayment(timeoutMs);

        // Payment received!
        this.handlePaymentSuccess(transaction);
      } catch (error) {
        this.handleError(error);
      }
    }

    /**
     * Generate unique booking ID
     * @returns {string} Booking ID
     */
    generateBookingId() {
      // Use crypto.randomUUID() if available, otherwise fallback
      if (typeof crypto !== 'undefined' && crypto.randomUUID) {
        return crypto.randomUUID();
      }

      // Fallback UUID generation
      return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
        const r = Math.random() * 16 | 0;
        const v = c === 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
      });
    }

    /**
     * Generate payment request object
     * @returns {Object} Payment request
     */
    generatePaymentRequest() {
      const amountLamports = this.usdcToLamports(this.config.paymentAmountUSDC);
      const tokenMint = USDC_MINT[this.config.paymentNetwork];

      const memo = JSON.stringify({
        booking_id: this.bookingId,
        type: 'calendly_booking',
        timestamp: Date.now()
      });

      return {
        booking_id: this.bookingId,
        wallet_address: this.config.walletAddress,
        amount_usdc: this.config.paymentAmountUSDC,
        amount_lamports: amountLamports,
        token_mint: tokenMint,
        network: this.config.paymentNetwork,
        memo: memo,
        expires_at: Date.now() + (this.config.timeoutSeconds * 1000)
      };
    }

    /**
     * Convert USDC amount to lamports
     * @param {number} usdcAmount - USDC amount
     * @returns {number} Amount in lamports
     */
    usdcToLamports(usdcAmount) {
      // USDC has 6 decimals
      return Math.floor(usdcAmount * 1_000_000);
    }

    /**
     * Handle successful payment
     * @param {Object} transaction - Transaction details
     */
    handlePaymentSuccess(transaction) {
      console.log('Payment successful:', transaction);
      this.state = STATES.PAYMENT_CONFIRMED;
      this.ui.showPaymentSuccess(transaction);
      this.state = STATES.BOOKING_ACTIVE;
    }

    /**
     * Handle errors
     * @param {Error} error - Error object
     */
    handleError(error) {
      console.error('Widget error:', error);
      this.state = STATES.ERROR;

      let message = 'An error occurred. Please try again.';
      let canRetry = false;

      if (error.message === 'Payment timeout') {
        message = 'Payment timeout. The payment window has expired.';
        canRetry = true;
      } else if (error.message === 'SSE connection error') {
        message = 'Connection error. Unable to connect to payment server.';
        canRetry = this.reconnectAttempts < MAX_RECONNECT_ATTEMPTS;
      }

      this.ui.showError(message, canRetry ? () => this.handleRetry() : null);
    }

    /**
     * Handle retry attempt
     */
    async handleRetry() {
      this.reconnectAttempts++;
      console.log(`Retry attempt ${this.reconnectAttempts}/${MAX_RECONNECT_ATTEMPTS}`);

      // Reset state
      this.state = STATES.INIT;

      // Start new payment flow
      await this.startPaymentFlow();
    }

    /**
     * Cleanup
     */
    destroy() {
      if (this.monitor) {
        this.monitor.stop();
      }
      if (this.ui) {
        this.ui.destroy();
      }
    }
  }

  // ============================================================================
  // Auto-initialization
  // ============================================================================

  /**
   * Initialize widget from element
   * @param {string|HTMLElement} selector - Element or selector
   * @param {Object} options - Configuration options
   * @returns {PaymentBookingWidget} Widget instance
   */
  function init(selector, options = {}) {
    const element = typeof selector === 'string'
      ? document.querySelector(selector)
      : selector;

    if (!element) {
      throw new Error('Widget element not found');
    }

    const widget = new PaymentBookingWidget(element, options);
    widget.init();
    return widget;
  }

  // Auto-initialize on DOMContentLoaded
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      const element = document.getElementById('payment-booking-widget');
      if (element) {
        init(element);
      }
    });
  } else {
    // DOM already loaded
    const element = document.getElementById('payment-booking-widget');
    if (element) {
      init(element);
    }
  }

  // Export to global scope
  window.PaymentBookingWidget = {
    init: init,
    STATES: STATES
  };

})();
