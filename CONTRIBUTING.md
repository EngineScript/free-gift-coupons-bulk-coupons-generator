# Contributing to Free Gift Coupons Bulk Coupon Generator

Thank you for considering a contribution to Free Gift Coupons Bulk Coupon Generator. This guide keeps development, code quality, and review expectations aligned with this plugin.

## Code of Conduct

This project follows the [WordPress Community Code of Conduct](https://make.wordpress.org/handbook/community-code-of-conduct/). By participating, you are expected to uphold this code.

## Development Environment

### Requirements

- **PHP**: 8.3 or higher
- **WordPress**: 7.0 or higher
- **WooCommerce**: Required for plugin functionality
- **Free Gift Coupons for WooCommerce**: Required for end-to-end free gift coupon behavior
- **Composer**: For dependency management and quality tools
- **Git**: For version control

### Setup

1. Fork the repository on GitHub.
2. Clone your fork locally:

   ```bash
   git clone https://github.com/YOUR-USERNAME/free-gift-coupons-bulk-coupons-generator.git
   cd free-gift-coupons-bulk-coupons-generator
   ```

3. Install dependencies:

   ```bash
   composer install
   ```

4. Create a feature branch:

   ```bash
   git checkout -b feature/your-feature-name
   ```

## Coding Standards

This project follows [WordPress Coding Standards](https://developer.wordpress.org/coding-standards/) for PHP, JavaScript, CSS, HTML, and accessibility.

Project-owned JavaScript should use modern ES2025+ syntax for the WordPress 7.0+ browser support baseline. Prefer native DOM APIs, `const`/`let`, arrow functions, optional chaining, nullish coalescing, template literals, and modules where appropriate. Use legacy JavaScript patterns only when a WordPress or WooCommerce integration requires them.

### Key Principles

1. **Security First**: Validate and sanitize input, escape output, protect forms with nonces, and check capabilities before privileged actions.
2. **Performance**: Use WordPress caching mechanisms, avoid unnecessary database work, and enqueue assets only where needed.
3. **Internationalization**: Mark user-facing strings with WordPress i18n functions and use the `free-gift-bulk-coupon-generator` text domain.
4. **Accessibility**: Use semantic markup and preserve keyboard and screen reader behavior in admin UI changes.

## Code Quality Tools

Run the main checks before submitting a pull request:

```bash
composer run phpcs
composer run phpstan
composer run phpmd
composer run psalm
composer test
```

## File Structure

```text
free-gift-bulk-coupon-generator/
|-- free-gift-bulk-coupon-generator.php # Main plugin file
|-- includes/                           # Plugin PHP classes
|   |-- class-fgcbg-plugin.php
|   |-- class-fgcbg-dependencies.php
|   |-- class-fgcbg-coupon-expiry.php
|   |-- class-fgcbg-coupon-generator.php
|   |-- class-fgcbg-ajax-handler.php
|   |-- class-fgcbg-admin-assets.php
|   `-- class-fgcbg-admin-page.php
|-- assets/                             # Admin CSS and JavaScript
|-- languages/                          # Translation template
|   `-- free-gift-bulk-coupon-generator.pot
|-- tests/                              # PHPUnit unit tests (tests/unit) and admin script tests (tests/js)
|-- stubs/                              # Static-analysis stubs
|-- README.md                           # Project documentation
|-- readme.txt                          # WordPress.org readme
|-- CHANGELOG.md                        # Version history
|-- CONTRIBUTING.md                     # This file
|-- LICENSE                             # GPL license
|-- composer.json                       # PHP dependencies
|-- package.json                        # Admin script test dependencies (jsdom)
|-- phpcs-wordpress.xml                 # PHPCS configuration (composer phpcs, CI)
|-- phpcs.xml                           # The part Codacy can run, generated from phpcs-wordpress.xml
|-- phpstan.neon                        # PHPStan configuration
|-- phpmd.xml                           # PHPMD configuration
|-- biome.json                          # Biome lint rules (npm run lint:biome, CI, Codacy)
|-- .pylintrc                           # Pylint checks for .github/scripts (CI, Codacy)
|-- bandit.yml                          # Bandit settings for .github/scripts (CI, Codacy)
|-- eslint.wordpress.config.mjs         # ESLint configuration (npm run lint:js, CI)
|-- eslint.config.mjs                   # Its settings without the WordPress standards, for Codacy
|-- stylelint-wordpress.json            # Stylelint configuration (npm run lint:css, CI)
|-- .stylelintrc.json                   # Its plain Stylelint rules, generated for Codacy
`-- .github/                            # GitHub workflows and templates
```

Codacy reads `phpcs.xml`, `phpmd.xml`, `eslint.config.mjs`, and `.stylelintrc.json`, but it installs no WordPress coding standards, no PHPCSExtra, no WordPress ESLint or Stylelint packages, and only PHPMD 2. Keep those files to what Codacy installs; the full configurations add the rest. After changing `phpcs-wordpress.xml` or `stylelint-wordpress.json`, or updating their packages, regenerate the Codacy copies with `python .github/scripts/codacy-configs.py phpcs` and `python .github/scripts/codacy-configs.py stylelint`. CI fails when they are out of date. Codacy also reads `biome.json`, `.pylintrc`, and `bandit.yml`, and CI runs Biome (`npm run lint:biome`), Pylint, and Bandit with the same files, so a pull request gets every check Codacy runs before Codacy does.

## Making Changes

### Before You Start

1. Check existing [issues](https://github.com/EngineScript/free-gift-coupons-bulk-coupons-generator/issues) and [pull requests](https://github.com/EngineScript/free-gift-coupons-bulk-coupons-generator/pulls).
2. Create an issue for significant behavior changes.
3. Follow the existing code patterns in the relevant `includes/` class.

### Code Requirements

- **Input validation**: Validate all user input before use.
- **Output escaping**: Use `esc_html()`, `esc_attr()`, `esc_url()`, or another context-appropriate escaping function.
- **Sanitization**: Use WordPress sanitizers such as `sanitize_text_field()`, `sanitize_textarea_field()`, and `absint()`.
- **Nonce verification**: Use WordPress nonces for forms and state-changing requests.
- **Capability checks**: Verify permissions with `current_user_can()`.
- **PHPDoc**: Add `@param`, `@return`, and `@since` tags for new public functions and methods.

### Example Function

```php
/**
 * Example function with proper documentation.
 *
 * @since 1.6.0
 * @param string $input User input to process.
 * @return string Sanitized output.
 */
function fgcbg_example_function( string $input ): string {
    if ( ! current_user_can( 'manage_options' ) ) {
        return '';
    }

    $sanitized = sanitize_text_field( $input );

    return esc_html( $sanitized );
}
```

### Testing

1. **Manual testing**:

   - Test with WordPress 7.0 or higher.
   - Test with PHP 8.3 or higher.
   - Verify the generator screen at **WooCommerce > Coupon Generator** and at **Marketing > Coupon Generator**, where the Marketing menu is highlighted.
   - Verify product search, batch generation progress, the optional expiry date, and the generated code export.
   - Verify WooCommerce coupon creation and Free Gift Coupons metadata.

2. **Automated testing**:

   - Run PHPCS for coding standards (`composer phpcs`).
   - Run PHPStan and Psalm for static analysis (`composer phpstan`, `composer psalm`).
   - Run PHPMD for code quality checks (`composer phpmd`).
   - Run the PHPUnit unit tests (`composer test`).
   - Run the admin script tests (`npm install`, then `npm test`; Node.js 22.22.2 or later and PHP on the path).
   - Run them with coverage of `assets/js/admin.js` (`npm run test:coverage`). It fails below the line, branch, and function minimums in `package.json`, as CI does, and writes `coverage/lcov.info`.
   - Mutation tests (Infection) change the shipped PHP one piece at a time and run the unit tests: a change that no test notices marks a gap. `composer mutation:changed` covers the lines your branch changes; `composer mutation` covers everything and takes about 1 minute. `npm run mutation` (Stryker) does the same for `assets/js/admin.js`. Run the one for the language you changed before you open a pull request that changes the plugin's PHP or JavaScript, and add a test for each gap it shows, or say in the pull request why it is harmless. They run locally only, not in CI, and the PHP ones need Docker: they run in a container on a copy of the repository, because changed code can write or delete at a wrong path.
   - Run the browser tests with a real shop (`tests/e2e/README.md`) when you have a copy of Free Gift Coupons for WooCommerce. It is a paid plugin, so CI cannot run them.
   - Run the JavaScript, Markdown and CSS linters (`npm run lint:js`, `npm run lint:md`, `npm run lint:css`).
   - The lint job also runs yamllint, actionlint, zizmor, Ruff and mypy on the workflows and the scripts in `.github`; `tools/lint-requirements.txt` pins their versions and checksums.
   - The WordPress integration tests are generated and run by the compatibility workflow on GitHub Actions, across WordPress 7.0, the latest release, and nightly, and PHP 8.3 to 8.5.

## Submitting Changes

### Pull Request Process

1. Create a feature branch:

   ```bash
   git checkout -b feature/description-of-change
   ```

2. Make your changes:

   - Follow WordPress coding standards.
   - Add or update tests where useful.
   - Update documentation when behavior changes.

3. Run checks:

   ```bash
   composer run check-all
   ```

4. Commit your changes:

   ```bash
   git add .
   git commit -m "fix: preserve free gift coupon metadata"
   ```

5. Push and open a pull request:

   ```bash
   git push origin feature/description-of-change
   ```

### Commit Message Format

Use [Conventional Commits](https://conventionalcommits.org/):

- `feat:` New features
- `fix:` Bug fixes
- `docs:` Documentation changes
- `style:` Code style changes
- `refactor:` Code refactoring
- `test:` Test additions or changes
- `chore:` Maintenance tasks

## Pull Request Checklist

- [ ] Code follows WordPress coding standards
- [ ] Public functions and methods have useful PHPDoc
- [ ] Security best practices are implemented
- [ ] PHPCS, PHPStan, PHPMD, Psalm, and PHPUnit checks pass
- [ ] Manual testing is complete
- [ ] Documentation is updated if needed
- [ ] CHANGELOG.md and readme.txt are updated if behavior changes

## Version Management

When releasing new versions, update these files:

- `free-gift-bulk-coupon-generator.php` plugin header and `FGCBG_PLUGIN_VERSION`
- `includes/` version-dependent UI copy if needed
- `README.md`
- `readme.txt`
- `CHANGELOG.md`
- `languages/free-gift-bulk-coupon-generator.pot`

This project follows [Semantic Versioning](https://semver.org/):

- **MAJOR**: Breaking changes
- **MINOR**: New features
- **PATCH**: Bug fixes

## Translation Template

Use the literal `free-gift-bulk-coupon-generator` text domain for user-facing strings. Add translator comments for placeholders, use numbered placeholders when there is more than one, and escape translated text for its output context.

The translation template, `languages/free-gift-bulk-coupon-generator.pot`, is generated locally and committed; no workflow regenerates it. Before committing a change to a shipped PHP or JavaScript file, run this from the repository root with WP-CLI's `i18n` command available:

```bash
composer make-pot
```

The script scans the shipped PHP and JavaScript files and names the GitHub issue tracker as the template's bug report address. When only the creation date would change, it puts the committed template back, so it is safe to run every time. Review message text, source references, translator notes, and plural forms in the generated diff, and commit the template with the change. A POT is a translation template; it does not provide a translated interface.

## Support Channels

- **Issues**: [GitHub Issues](https://github.com/EngineScript/free-gift-coupons-bulk-coupons-generator/issues)
- **Security**: Report security issues privately through the [vulnerability report form](https://github.com/EngineScript/free-gift-coupons-bulk-coupons-generator/security/advisories/new); see [SECURITY.md](SECURITY.md)

## Resources

- [WordPress Plugin Handbook](https://developer.wordpress.org/plugins/)
- [WordPress Coding Standards](https://developer.wordpress.org/coding-standards/)
- [WordPress Security Guidelines](https://developer.wordpress.org/plugins/security/)
- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [PHP_CodeSniffer](https://github.com/squizlabs/PHP_CodeSniffer)
- [PHPStan](https://phpstan.org/)
- [WordPress Plugin Check](https://wordpress.org/plugins/plugin-check/)

## License

By contributing to Free Gift Coupons Bulk Coupon Generator, you agree that your contributions will be licensed under [GPL-3.0-or-later](LICENSE).
