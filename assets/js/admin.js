/**
 * Free Gift Coupons Bulk Generator - Admin JavaScript.
 *
 * Modern browser code for the WordPress 7.0+ admin. Request-specific data is
 * injected before this file as `fgcbgAdminConfig`. Every limit and every
 * message comes from that object; without it the script shows the notice the
 * page already contains and does nothing else.
 */

( () => {
	const config = Object.freeze( globalThis.fgcbgAdminConfig ?? {} );

	const selectors = Object.freeze( {
		codeLength: '#coupon_code_length',
		configError: '#fgcbg-config-error',
		copyCodes: '#fgcbg-copy-codes',
		copyStatus: '#fgcbg-copy-status',
		couponCount: '#number_of_coupons',
		downloadCsv: '#fgcbg-download-csv',
		downloadTxt: '#fgcbg-download-txt',
		expiryDate: '#coupon_expiry_date',
		form: '.fgcbg-form',
		generatedCodes: '#fgcbg-generated-codes',
		prefix: '#coupon_prefix',
		productIds: '#fgcbg_product_ids',
		progress: '#fgcbg-progress',
		progressBar: '#fgcbg-progress-bar',
		progressText: '#fgcbg-progress-text',
		results: '#fgcbg-results',
		submitButton: '.button-primary',
		warning: '#coupon-count-warning',
	} );

	/** Coupon totals above this ask for confirmation before generating. */
	const CONFIRM_ABOVE = 25;

	/** Coupon totals above this show a caution beside the field. */
	const CAUTION_ABOVE = 50;

	/** Every notice this script shows. */
	const NOTICES = '.fgcbg-error-message, .fgcbg-success-message, .fgcbg-warning-message';

	/** Milliseconds the confirmation beside the copy button stays visible. */
	const COPY_STATUS_DURATION = 4000;

	/**
	 * Files the generated codes can be downloaded as, one code per line.
	 *
	 * Codes hold only lower-case letters and digits, so a CSV row needs no
	 * quoting and cannot start a spreadsheet formula. The CSV has no heading
	 * row and ends each row with CRLF, as RFC 4180 describes.
	 */
	const DOWNLOAD_FORMATS = Object.freeze( {
		csv: Object.freeze( { filename: 'free-gift-coupon-codes.csv', lineEnding: '\r\n', type: 'text/csv;charset=utf-8' } ),
		txt: Object.freeze( { filename: 'free-gift-coupon-codes.txt', lineEnding: '\n', type: 'text/plain;charset=utf-8' } ),
	} );

	function message( key ) {
		return String( config[ key ] ?? '' );
	}

	function formatMessage( key, replacements ) {
		let template = message( key );

		for ( const [ placeholder, value ] of replacements ) {
			template = template.replace( placeholder, String( value ) );
		}

		return template;
	}

	/**
	 * Say how many coupons of a run exist.
	 *
	 * @param {string} key   - Configuration key of the message.
	 * @param {Object} state - Batch state.
	 * @return {string} Message text.
	 */
	function progressMessage( key, state ) {
		return formatMessage( key, [
			[ '%1$d', state.generated ],
			[ '%2$d', state.total ],
		] );
	}

	function limit( key ) {
		return Number.parseInt( config[ key ], 10 );
	}

	const BATCH_SIZE = limit( 'batch_size' );
	const MAX_COUPON_COUNT = limit( 'max_coupon_count_value' );
	const MAX_PREFIX_LENGTH = limit( 'max_prefix_length' );
	const MIN_CODE_LENGTH = limit( 'min_code_length' );
	const MAX_CODE_LENGTH = limit( 'max_code_length' );

	/**
	 * Check that the server supplied everything the script needs.
	 *
	 * @return {boolean} True when the configuration is usable.
	 */
	function isConfigured() {
		const limits = [ BATCH_SIZE, MAX_COUPON_COUNT, MAX_PREFIX_LENGTH, MIN_CODE_LENGTH, MAX_CODE_LENGTH ];

		return message( 'ajax_url' ) !== '' &&
			message( 'nonce' ) !== '' &&
			limits.every( ( value ) => Number.isInteger( value ) && value > 0 );
	}

	/**
	 * Announce a message to assistive technology when WordPress provides the helper.
	 *
	 * @param {string} text       - Message text.
	 * @param {string} politeness - 'polite' or 'assertive'.
	 * @return {void}
	 */
	function speak( text, politeness ) {
		globalThis.wp?.a11y?.speak?.( text, politeness );
	}

	/**
	 * Create an element safely from a static tag name.
	 *
	 * @param {string} tag   - Tag name.
	 * @param {Object} attrs - Attribute key/value pairs.
	 * @return {HTMLElement} The new element.
	 */
	function createElement( tag, attrs = {} ) {
		const element = document.createElement( tag );

		for ( const [ key, value ] of Object.entries( attrs ) ) {
			element.setAttribute( key, value );
		}

		return element;
	}

	/**
	 * Build a coupon-count warning span using safe DOM construction.
	 *
	 * @param {string} modifier - CSS BEM modifier.
	 * @param {string} text     - Warning message text.
	 * @return {HTMLElement} The warning span element.
	 */
	function buildWarningSpan( modifier, text ) {
		const warning = createElement( 'span', {
			class: `fgcbg-coupon-count-warning is-${ modifier }`,
			id: 'coupon-count-warning',
		} );

		warning.textContent = text;

		return warning;
	}

	/**
	 * Build a WordPress admin notice with safe text content.
	 *
	 * @param {string} className - Notice CSS classes.
	 * @param {string} text      - Notice message text.
	 * @return {HTMLElement} The notice element.
	 */
	function buildNotice( className, text ) {
		const notice = createElement( 'div', { class: className } );
		const paragraph = createElement( 'p' );

		paragraph.textContent = String( text );
		notice.append( paragraph );

		return notice;
	}

	class AdminController {
		constructor() {
			const form = document.querySelector( selectors.form );

			this.elements = Object.freeze( {
				codeLength: document.querySelector( selectors.codeLength ),
				configError: document.querySelector( selectors.configError ),
				copyCodes: document.querySelector( selectors.copyCodes ),
				copyStatus: document.querySelector( selectors.copyStatus ),
				couponCount: document.querySelector( selectors.couponCount ),
				downloadCsv: document.querySelector( selectors.downloadCsv ),
				downloadTxt: document.querySelector( selectors.downloadTxt ),
				expiryDate: document.querySelector( selectors.expiryDate ),
				form,
				generatedCodes: document.querySelector( selectors.generatedCodes ),
				prefix: document.querySelector( selectors.prefix ),
				products: document.querySelector( selectors.productIds ),
				progress: document.querySelector( selectors.progress ),
				progressBar: document.querySelector( selectors.progressBar ),
				progressText: document.querySelector( selectors.progressText ),
				results: document.querySelector( selectors.results ),
				submitButton: form?.querySelector( selectors.submitButton ) ?? null,
			} );

			// What the user fills in; a run locks these fields until it ends.
			this.fields = Object.freeze( [
				this.elements.products,
				this.elements.couponCount,
				this.elements.prefix,
				this.elements.codeLength,
				this.elements.expiryDate,
			].filter( Boolean ) );

			// Kept as a property so the same function can be added and removed.
			this.onBeforeUnload = ( event ) => this.warnBeforeUnload( event );
			this.focusedControl = null;
			this.copyStatusTimer = 0;
		}

		/** Bootstrap all event bindings. */
		init() {
			if ( ! this.elements.form ) {
				return;
			}

			if ( ! isConfigured() ) {
				this.showConfigurationError();
				return;
			}

			this.bindEvents();
			this.initFormValidation();
		}

		/**
		 * Reveal the notice the page ships for missing settings and disable the form.
		 *
		 * @return {void}
		 */
		showConfigurationError() {
			if ( this.elements.configError ) {
				this.elements.configError.hidden = false;
			}

			this.setSubmitButtonDisabled( true );
			this.elements.form.addEventListener( 'submit', ( event ) => event.preventDefault() );
		}

		/** Attach DOM event handlers. */
		bindEvents() {
			this.elements.form.addEventListener( 'submit', ( event ) => this.handleFormSubmission( event ) );
			this.elements.prefix?.addEventListener( 'input', () => this.formatPrefix() );
			this.elements.couponCount?.addEventListener( 'input', () => this.updateCountWarning() );
			this.elements.couponCount?.addEventListener( 'change', () => this.normalizeCouponCount() );
			this.elements.codeLength?.addEventListener( 'change', () => this.normalizeCodeLength() );
			this.elements.copyCodes?.addEventListener( 'click', () => void this.copyGeneratedCodes() );
			this.elements.downloadTxt?.addEventListener( 'click', () => this.downloadGeneratedCodes( 'txt' ) );
			this.elements.downloadCsv?.addEventListener( 'click', () => this.downloadGeneratedCodes( 'csv' ) );
		}

		/**
		 * Handle form submission: validate, confirm large batches, run AJAX generation.
		 *
		 * @param {SubmitEvent} event - Submit event.
		 * @return {void}
		 */
		handleFormSubmission( event ) {
			event.preventDefault();
			this.clearNotices();

			if ( ! this.validateForm() ) {
				return;
			}

			const total = Number.parseInt( this.elements.couponCount.value, 10 );

			if ( total > CONFIRM_ABOVE ) {
				const confirmation = formatMessage( 'confirm_large_batch', [
					[ '%d', total ],
				] );

				// eslint-disable-next-line no-alert
				if ( ! globalThis.confirm( confirmation ) ) {
					return;
				}
			}

			void this.runBatchGeneration( total );
		}

		/**
		 * Run AJAX batch coupon generation with progress feedback.
		 *
		 * @param {number} total - Total coupons to generate.
		 * @return {Promise<void>}
		 */
		async runBatchGeneration( total ) {
			const state = {
				// Read once, so that every coupon of the run is made from the same choices.
				choices: this.readChoices(),
				collectedCodes: [],
				generated: 0,
				remaining: total,
				total,
				warning: '',
			};

			this.prepareBatchGeneration( state );

			try {
				await this.generateCouponBatches( state );
			} catch {
				// The request may have reached the server, so coupons may exist that this page never saw.
				this.showRunError( message( 'response_unreadable' ) );
			} finally {
				this.finishBatchGeneration( state );
			}
		}

		/**
		 * Read what the coupons of a run are made from.
		 *
		 * @return {{fields: Object, productIds: string[]}} Request fields, and the selected products.
		 */
		readChoices() {
			return {
				fields: {
					coupon_code_length: this.elements.codeLength?.value ?? '',
					coupon_expiry_date: this.elements.expiryDate?.value ?? '',
					coupon_prefix: this.elements.prefix?.value ?? '',
				},
				productIds: this.getSelectedProductIds(),
			};
		}

		/**
		 * Prepare the form controls before batch generation begins.
		 *
		 * @param {Object} state - Batch state, with no coupons yet.
		 * @return {void}
		 */
		prepareBatchGeneration( state ) {
			this.elements.form.classList.add( 'loading' );
			globalThis.addEventListener( 'beforeunload', this.onBeforeUnload );
			// A disabled control loses keyboard focus; remember which one had it, so the run can give it back.
			const { activeElement } = this.elements.form.ownerDocument;
			this.focusedControl = [ ...this.fields, this.elements.submitButton ].includes( activeElement ) ? activeElement : null;
			this.setSubmitButtonDisabled( true );
			this.setFieldsDisabled( true );
			this.setProgressVisible( true );
			this.setResultsVisible( false );
			this.clearGeneratedCodes();
			this.setCopyStatus( '', false );
			this.showProgress( state, progressMessage( 'generating_progress', state ) );
		}

		/**
		 * Generate all coupon batches.
		 *
		 * @param {Object} state - Mutable batch state.
		 * @return {Promise<void>}
		 */
		async generateCouponBatches( state ) {
			while ( state.remaining > 0 ) {
				if ( ! await this.generateCouponBatch( state ) ) {
					return;
				}
			}
		}

		/**
		 * Generate a single coupon batch and update progress state.
		 *
		 * @param {Object} state - Mutable batch state.
		 * @return {Promise<boolean>} True when generation can continue.
		 */
		async generateCouponBatch( state ) {
			const batchSize = Math.min( BATCH_SIZE, state.remaining );
			const response = await this.sendBatchRequest( batchSize, state.choices );

			if ( response === 0 || response === -1 ) {
				this.showRunError( message( 'session_expired' ) );
				return false;
			}

			if ( ! response?.success ) {
				this.showBatchFailure( response );
				return false;
			}

			const generatedInBatch = this.addBatchResult( state, response );

			if ( generatedInBatch < 1 ) {
				this.showBatchFailure( response );
				return false;
			}

			this.showProgress( state, progressMessage( 'generating_progress', state ) );

			return true;
		}

		/**
		 * Add a successful AJAX response to the current batch state.
		 *
		 * @param {Object} state    - Mutable batch state.
		 * @param {Object} response - AJAX response payload.
		 * @return {number} Number of coupons generated in the batch.
		 */
		addBatchResult( state, response ) {
			const parsedGenerated = Number.parseInt( response.data?.generated ?? 0, 10 );
			const generatedInBatch = Number.isNaN( parsedGenerated ) ? 0 : parsedGenerated;

			state.generated += generatedInBatch;
			state.remaining = Math.max( 0, state.remaining - generatedInBatch );

			if ( Array.isArray( response.data?.codes ) ) {
				state.collectedCodes.push( ...response.data.codes.map( String ) );
			}

			// Every request reports the same products, so the first warning is enough.
			if ( state.warning === '' && typeof response.data?.warning === 'string' ) {
				state.warning = response.data.warning;
			}

			return generatedInBatch;
		}

		/**
		 * Show how far a run is, in the bar and in words.
		 *
		 * @param {Object} state - Batch state.
		 * @param {string} text  - The words.
		 * @return {void}
		 */
		showProgress( state, text ) {
			this.updateProgress( Math.min( 100, Math.round( ( state.generated / state.total ) * 100 ) ) );

			if ( this.elements.progressText ) {
				this.elements.progressText.textContent = text;
			}
		}

		/**
		 * Display the AJAX failure response.
		 *
		 * @param {Object|null|undefined} response - AJAX response payload.
		 * @return {void}
		 */
		showBatchFailure( response ) {
			this.showRunError( response?.data?.message ?? message( 'generation_failed' ) );
		}

		/**
		 * Restore controls and reveal generated coupon results.
		 *
		 * @param {Object} state - Mutable batch state.
		 * @return {void}
		 */
		finishBatchGeneration( state ) {
			this.elements.form.classList.remove( 'loading' );
			globalThis.removeEventListener( 'beforeunload', this.onBeforeUnload );
			this.setSubmitButtonDisabled( false );
			this.setFieldsDisabled( false );
			this.restoreFocus();

			if ( state.generated > 0 ) {
				this.showBatchResults( state );
			} else {
				this.setProgressVisible( false );
			}

			// Last, when everything the run shows has its place.
			this.scrollToNotice();
		}

		/**
		 * Display completed batch generation results.
		 *
		 * @param {Object} state - Mutable batch state.
		 * @return {void}
		 */
		showBatchResults( state ) {
			this.setGeneratedCodes( state.collectedCodes );
			this.setResultsVisible( true );

			if ( state.remaining === 0 ) {
				this.showProgress( state, progressMessage( 'progress_finished', state ) );
				this.showSuccessMessage( formatMessage( 'generation_complete', [
					[ '%d', state.generated ],
				] ) );
			} else {
				this.showProgress( state, progressMessage( 'progress_stopped', state ) );
			}

			if ( state.warning !== '' ) {
				this.showWarningMessage( state.warning );
			}
		}

		/**
		 * Return keyboard focus after a run to the button or field that had it as the run began.
		 *
		 * Only when nothing else has taken focus since, so focus is never
		 * pulled away from where the user has moved it.
		 *
		 * @return {void}
		 */
		restoreFocus() {
			const { activeElement } = document;

			if ( ! activeElement || activeElement === document.body || activeElement === this.focusedControl ) {
				this.focusedControl?.focus();
			}

			this.focusedControl = null;
		}

		/**
		 * Toggle the submit button disabled state when the button exists.
		 *
		 * @param {boolean} disabled - Whether the submit button is disabled.
		 * @return {void}
		 */
		setSubmitButtonDisabled( disabled ) {
			if ( this.elements.submitButton ) {
				this.elements.submitButton.disabled = disabled;
			}
		}

		/**
		 * Lock or unlock the fields the coupons are made from.
		 *
		 * WooCommerce's enhanced select follows the state of the product field by itself.
		 *
		 * @param {boolean} disabled - Whether the fields are disabled.
		 * @return {void}
		 */
		setFieldsDisabled( disabled ) {
			for ( const field of this.fields ) {
				field.disabled = disabled;
			}
		}

		/**
		 * Toggle progress visibility when the progress element exists.
		 *
		 * @param {boolean} visible - Whether progress should be visible.
		 * @return {void}
		 */
		setProgressVisible( visible ) {
			if ( this.elements.progress ) {
				this.elements.progress.hidden = ! visible;
			}
		}

		/**
		 * Toggle results visibility when the results element exists.
		 *
		 * @param {boolean} visible - Whether results should be visible.
		 * @return {void}
		 */
		setResultsVisible( visible ) {
			if ( this.elements.results ) {
				this.elements.results.hidden = ! visible;
			}
		}

		/** Clear any previously generated coupon codes. */
		clearGeneratedCodes() {
			this.setGeneratedCodes( [] );
		}

		/**
		 * Replace the generated coupon code textarea contents.
		 *
		 * @param {string[]} codes - Coupon codes.
		 * @return {void}
		 */
		setGeneratedCodes( codes ) {
			if ( this.elements.generatedCodes ) {
				this.elements.generatedCodes.value = codes.join( '\n' );
			}
		}

		/**
		 * Send a single batch AJAX request.
		 *
		 * @param {number}                                 batchSize - Number of coupons for this batch.
		 * @param {{fields: Object, productIds: string[]}} choices   - What the coupons are made from, from readChoices().
		 * @return {Promise<Object>} Parsed JSON response.
		 */
		async sendBatchRequest( batchSize, choices ) {
			const body = new URLSearchParams( {
				...choices.fields,
				action: 'fgcbg_generate_batch',
				batch_size: String( batchSize ),
				nonce: message( 'nonce' ),
			} );

			for ( const productId of choices.productIds ) {
				body.append( 'product_ids[]', productId );
			}

			const response = await fetch( message( 'ajax_url' ), {
				body,
				credentials: 'same-origin',
				headers: {
					Accept: 'application/json',
				},
				method: 'POST',
			} );
			const payload = await response.json().catch( () => null );

			// WordPress answers 0 (logged out or unknown action) or -1 (nonce refused); nothing was created.
			if ( payload === 0 || payload === -1 ) {
				return payload;
			}

			if ( ! payload ) {
				throw new Error( `Unexpected AJAX response: ${ response.status }` );
			}

			return payload;
		}

		/** Reduce the coupon prefix to lower-case letters and digits as it is typed, as codes are stored. */
		formatPrefix() {
			const { prefix } = this.elements;

			if ( ! prefix ) {
				return;
			}

			prefix.value = String( prefix.value )
				.replaceAll( /[^a-zA-Z0-9]/g, '' )
				.toLowerCase()
				.slice( 0, MAX_PREFIX_LENGTH );
		}

		/**
		 * Show or clear the coupon-count warning without changing what was typed.
		 *
		 * @return {void}
		 */
		updateCountWarning() {
			const { couponCount } = this.elements;

			if ( ! couponCount ) {
				return;
			}

			document.querySelector( selectors.warning )?.remove();

			const count = Number.parseInt( couponCount.value, 10 );

			if ( Number.isNaN( count ) ) {
				return;
			}

			if ( count > MAX_COUPON_COUNT ) {
				couponCount.insertAdjacentElement(
					'afterend',
					buildWarningSpan(
						'error',
						formatMessage( 'max_coupons_warning', [
							[ '%d', MAX_COUPON_COUNT ],
						] ),
					),
				);
				return;
			}

			if ( count > CAUTION_ABOVE ) {
				couponCount.insertAdjacentElement(
					'afterend',
					buildWarningSpan( 'caution', message( 'many_coupons_warning' ) ),
				);
			}
		}

		/**
		 * Bring the coupon count into range once the user has finished editing it.
		 *
		 * @return {void}
		 */
		normalizeCouponCount() {
			const { couponCount } = this.elements;

			if ( ! couponCount ) {
				return;
			}

			const count = Number.parseInt( String( couponCount.value ).replaceAll( /\D/g, '' ), 10 );

			if ( Number.isNaN( count ) || count < 1 ) {
				couponCount.value = '1';
			} else {
				couponCount.value = String( Math.min( count, MAX_COUPON_COUNT ) );
			}

			this.updateCountWarning();
		}

		/**
		 * Bring the random code length into range once the user has finished editing it.
		 *
		 * @return {void}
		 */
		normalizeCodeLength() {
			const { codeLength } = this.elements;

			if ( ! codeLength ) {
				return;
			}

			const length = Number.parseInt( String( codeLength.value ).replaceAll( /\D/g, '' ), 10 );

			if ( Number.isNaN( length ) || length < MIN_CODE_LENGTH ) {
				codeLength.value = String( MIN_CODE_LENGTH );
				return;
			}

			codeLength.value = String( Math.min( length, MAX_CODE_LENGTH ) );
		}

		/**
		 * Run all field validations.
		 *
		 * @return {boolean} True when valid.
		 */
		validateForm() {
			const errors = [];
			let firstInvalid = null;
			const validations = [
				[ () => this.validateProductSelection( errors ), this.elements.products ],
				[ () => this.validateCouponCount( errors ), this.elements.couponCount ],
				[ () => this.validateCodeLength( errors ), this.elements.codeLength ],
				[ () => this.validateExpiryDate( errors ), this.elements.expiryDate ],
			];

			for ( const [ validate, field ] of validations ) {
				this.clearInvalid( field );

				if ( ! validate() ) {
					this.markInvalid( field );
					firstInvalid ??= field;
				}
			}

			if ( errors.length > 0 ) {
				this.showFormError( errors.join( '\n' ) );
				firstInvalid?.focus();
			}

			return errors.length === 0;
		}

		/**
		 * Validate product selection.
		 *
		 * @param {string[]} errors - Collector array.
		 * @return {boolean} True when valid.
		 */
		validateProductSelection( errors ) {
			if ( this.getSelectedProductIds().length === 0 ) {
				errors.push( message( 'select_product' ) );
				return false;
			}

			return true;
		}

		/**
		 * Validate coupon count field.
		 *
		 * @param {string[]} errors - Collector array.
		 * @return {boolean} True when valid.
		 */
		validateCouponCount( errors ) {
			const raw = this.elements.couponCount?.value.trim() ?? '';
			const count = Number.parseInt( raw, 10 );

			if ( ! raw || Number.isNaN( count ) || count < 1 ) {
				errors.push( message( 'invalid_coupon_count' ) );
				return false;
			}

			if ( count > MAX_COUPON_COUNT ) {
				errors.push( formatMessage( 'max_coupon_count', [
					[ '%d', MAX_COUPON_COUNT ],
				] ) );
				return false;
			}

			return true;
		}

		/**
		 * Validate random coupon-code length field.
		 *
		 * @param {string[]} errors - Collector array.
		 * @return {boolean} True when valid.
		 */
		validateCodeLength( errors ) {
			const raw = this.elements.codeLength?.value.trim() ?? '';
			const length = Number.parseInt( raw, 10 );

			if ( ! raw || Number.isNaN( length ) || length < MIN_CODE_LENGTH || length > MAX_CODE_LENGTH ) {
				errors.push( formatMessage( 'code_length_invalid', [
					[ '%1$d', MIN_CODE_LENGTH ],
					[ '%2$d', MAX_CODE_LENGTH ],
				] ) );
				return false;
			}

			return true;
		}

		/**
		 * Validate the optional expiry date field.
		 *
		 * A date input holds an empty string or a date as YYYY-MM-DD, and such
		 * dates sort as strings. A date the browser cannot read also leaves the
		 * value empty, so it is refused here rather than sent as no expiry.
		 *
		 * @param {string[]} errors - Collector array.
		 * @return {boolean} True when valid.
		 */
		validateExpiryDate( errors ) {
			const field = this.elements.expiryDate;

			if ( ! field ) {
				return true;
			}

			const value = field.value;
			const unreadable = field.validity?.badInput === true;
			const outOfRange = value !== '' && ( ( field.min !== '' && value < field.min ) || ( field.max !== '' && value > field.max ) );

			if ( unreadable || outOfRange ) {
				errors.push( message( 'expiry_date_invalid' ) );
				return false;
			}

			return true;
		}

		/**
		 * Copy the generated coupon codes to the clipboard, one code per line.
		 *
		 * The Clipboard API works only on a secure (HTTPS) page and may be
		 * refused by the browser. When it is missing or refused, the codes are
		 * selected in their field, so the user can copy them with the keyboard.
		 *
		 * @return {Promise<void>}
		 */
		async copyGeneratedCodes() {
			const field = this.elements.generatedCodes;
			const codes = field?.value.trim() ?? '';

			if ( codes === '' ) {
				return;
			}

			try {
				await globalThis.navigator.clipboard.writeText( codes );
			} catch {
				field.focus();
				field.select();
				this.setCopyStatus( message( 'copy_failed' ), true );
				speak( message( 'copy_failed' ), 'assertive' );
				return;
			}

			this.setCopyStatus( message( 'copy_success' ), false );
			speak( message( 'copy_success' ), 'polite' );
		}

		/**
		 * Show or hide the message beside the copy button.
		 *
		 * A confirmation hides itself after a few seconds; a failure stays
		 * until the next copy or run, because it tells the user what to do.
		 *
		 * @param {string}  text    - Message text, or an empty string to hide the message.
		 * @param {boolean} isError - Whether the message reports a failure.
		 * @return {void}
		 */
		setCopyStatus( text, isError ) {
			const status = this.elements.copyStatus;

			globalThis.clearTimeout( this.copyStatusTimer );

			if ( ! status ) {
				return;
			}

			status.textContent = text;
			status.hidden = text === '';
			status.classList.toggle( 'is-error', isError );

			if ( text !== '' && ! isError ) {
				this.copyStatusTimer = globalThis.setTimeout( () => this.setCopyStatus( '', false ), COPY_STATUS_DURATION );
			}
		}

		/**
		 * Download the generated coupon code list, one code per line.
		 *
		 * @param {string} format - A key of DOWNLOAD_FORMATS: 'txt' or 'csv'.
		 * @return {void}
		 */
		downloadGeneratedCodes( format ) {
			const codes = this.elements.generatedCodes?.value.trim() ?? '';

			if ( codes === '' ) {
				return;
			}

			const { filename, lineEnding, type } = DOWNLOAD_FORMATS[ format ];
			const blob = new Blob( [ codes.split( '\n' ).join( lineEnding ) + lineEnding ], { type } );
			const url = URL.createObjectURL( blob );
			const link = createElement( 'a', {
				download: filename,
				href: url,
			} );

			document.body.append( link );
			link.click();
			link.remove();

			globalThis.setTimeout( () => URL.revokeObjectURL( url ), 1000 );
		}

		/**
		 * Clear a field's invalid state when the user edits it.
		 *
		 * The state is deliberately not cleared on focus: validation moves focus
		 * to the first invalid field, and the mark has to survive that.
		 *
		 * @return {void}
		 */
		initFormValidation() {
			const fields = [
				this.elements.couponCount,
				this.elements.codeLength,
				this.elements.expiryDate,
			].filter( Boolean );

			for ( const field of fields ) {
				for ( const eventName of [ 'input', 'change' ] ) {
					field.addEventListener( eventName, () => this.clearInvalid( field ) );
				}
			}

			// The product field is a WooCommerce enhanced select, which reports changes through jQuery events only.
			if ( this.elements.products ) {
				globalThis.jQuery?.( this.elements.products ).on( 'change', () => this.clearInvalid( this.elements.products ) );
			}
		}

		/**
		 * The element that visibly represents a field.
		 *
		 * For the product field that is the select2 container WooCommerce inserts
		 * after the original, visually hidden select.
		 *
		 * @param {HTMLElement} field - Form field.
		 * @return {Element|null} The visible container, or null when the field is shown itself.
		 */
		getEnhancedContainer( field ) {
			const next = field.nextElementSibling;

			return next?.classList.contains( 'select2-container' ) ? next : null;
		}

		/**
		 * Mark a field as invalid for sighted and assistive-technology users.
		 *
		 * @param {HTMLElement|null} field - Form field.
		 * @return {void}
		 */
		markInvalid( field ) {
			if ( ! field ) {
				return;
			}

			field.classList.add( 'error' );
			field.setAttribute( 'aria-invalid', 'true' );
			this.getEnhancedContainer( field )?.classList.add( 'fgcbg-invalid' );
		}

		/**
		 * Remove a field's invalid state.
		 *
		 * @param {HTMLElement|null} field - Form field.
		 * @return {void}
		 */
		clearInvalid( field ) {
			if ( ! field ) {
				return;
			}

			field.classList.remove( 'error' );
			field.removeAttribute( 'aria-invalid' );
			this.getEnhancedContainer( field )?.classList.remove( 'fgcbg-invalid' );
		}

		/** Remove every notice this script has shown. */
		clearNotices() {
			document.querySelectorAll( NOTICES ).forEach( ( notice ) => {
				notice.remove();
			} );
		}

		/**
		 * Say above the form what has to be corrected before a run can start.
		 *
		 * @param {string} text - Error text.
		 * @return {void}
		 */
		showFormError( text ) {
			this.elements.form.before( buildNotice( 'notice notice-error fgcbg-error-message', text ) );
			this.scrollToNotice();
			speak( text, 'assertive' );
		}

		/**
		 * Say why a run stopped.
		 *
		 * @param {string} text - Error text.
		 * @return {void}
		 */
		showRunError( text ) {
			this.insertRunNotice( buildNotice( 'notice notice-error fgcbg-error-message', text ) );
			speak( text, 'assertive' );
		}

		/**
		 * Say that a run made all its coupons.
		 *
		 * @param {string} text - Success text.
		 * @return {void}
		 */
		showSuccessMessage( text ) {
			this.insertRunNotice( buildNotice( 'notice notice-success fgcbg-success-message', text ) );
			speak( text, 'polite' );
		}

		/**
		 * Add a warning about a run below its other notice.
		 *
		 * @param {string} text - Warning text.
		 * @return {void}
		 */
		showWarningMessage( text ) {
			this.insertRunNotice( buildNotice( 'notice notice-warning fgcbg-warning-message', text ) );
			speak( text, 'polite' );
		}

		/**
		 * Insert a notice about a run between the button and the codes, so that one screen holds both.
		 *
		 * @param {HTMLElement} notice - The notice element to insert.
		 * @return {void}
		 */
		insertRunNotice( notice ) {
			( this.elements.results ?? this.elements.form ).before( notice );
		}

		/**
		 * Scroll the first notice to the top of the screen, so that what follows it is on the screen too.
		 *
		 * @return {void}
		 */
		scrollToNotice() {
			const prefersReducedMotion = globalThis.matchMedia?.( '(prefers-reduced-motion: reduce)' ).matches ?? false;

			document.querySelector( NOTICES )?.scrollIntoView( {
				behavior: prefersReducedMotion ? 'auto' : 'smooth',
				block: 'start',
			} );
		}

		/**
		 * Update the visual progress bar.
		 *
		 * @param {number} percent - Progress percentage.
		 * @return {void}
		 */
		updateProgress( percent ) {
			if ( ! this.elements.progressBar ) {
				return;
			}

			this.elements.progressBar.style.transform = `scaleX(${ percent / 100 })`;
			this.elements.progressBar.setAttribute( 'aria-valuenow', String( percent ) );
		}

		/**
		 * Get selected product IDs from the WooCommerce enhanced select.
		 *
		 * @return {string[]} Selected product IDs.
		 */
		getSelectedProductIds() {
			return Array.from(
				this.elements.products?.selectedOptions ?? [],
				( option ) => option.value,
			).filter( Boolean );
		}

		/**
		 * Warn before navigating away during generation.
		 *
		 * Bound only while a run is in progress.
		 *
		 * @param {BeforeUnloadEvent} event - Before unload event.
		 * @return {string} Warning message for legacy browsers.
		 */
		warnBeforeUnload( event ) {
			const warning = message( 'generation_in_progress' );

			event.preventDefault();
			event.returnValue = warning;

			return warning;
		}
	}

	function boot() {
		new AdminController().init();
	}

	if ( document.readyState === 'loading' ) {
		document.addEventListener( 'DOMContentLoaded', boot, { once: true } );
	} else {
		boot();
	}
} )();
