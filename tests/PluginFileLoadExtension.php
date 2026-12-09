<?php
/**
 * PHPUnit extension that keeps the bootstrap from loading the plugin file for PluginFileLoadTest.
 *
 * @package FreeGiftCouponsBulkGenerator
 */

use PHPUnit\Event\TestSuite\Finished;
use PHPUnit\Event\TestSuite\FinishedSubscriber;
use PHPUnit\Event\TestSuite\Started;
use PHPUnit\Event\TestSuite\StartedSubscriber;
use PHPUnit\Runner\Extension\Extension;
use PHPUnit\Runner\Extension\Facade;
use PHPUnit\Runner\Extension\ParameterCollection;
use PHPUnit\TextUI\Configuration\Configuration;

/**
 * Sets FGCBG_TEST_DEFER_PLUGIN_LOAD while the PluginFileLoadTest class runs.
 *
 * Each test of PluginFileLoadTest runs in a separate process, which inherits the environment of
 * the test runner's process; the bootstrap skips the plugin file there when this variable is set.
 * The variable is set in the test runner's process, when the class's test suite starts, because
 * PHPUnit 13.5 and later no longer call the class setup of such a class in that process.
 */
final class FGCBG_Plugin_File_Load_Extension implements Extension {

	/**
	 * Register the subscribers that set and remove the variable.
	 *
	 * @param Configuration       $configuration PHPUnit configuration.
	 * @param Facade              $facade        Extension facade.
	 * @param ParameterCollection $parameters    Extension parameters.
	 * @return void
	 */
	public function bootstrap( Configuration $configuration, Facade $facade, ParameterCollection $parameters ): void {
		$facade->registerSubscribers(
			new class() implements StartedSubscriber {
				/**
				 * Set the variable when the PluginFileLoadTest suite starts.
				 *
				 * @param Started $event Test suite started event.
				 * @return void
				 */
				public function notify( Started $event ): void {
					if ( PluginFileLoadTest::class === $event->testSuite()->name() ) {
						putenv( 'FGCBG_TEST_DEFER_PLUGIN_LOAD=1' );
					}
				}
			},
			new class() implements FinishedSubscriber {
				/**
				 * Remove the variable when the PluginFileLoadTest suite finishes.
				 *
				 * @param Finished $event Test suite finished event.
				 * @return void
				 */
				public function notify( Finished $event ): void {
					if ( PluginFileLoadTest::class === $event->testSuite()->name() ) {
						putenv( 'FGCBG_TEST_DEFER_PLUGIN_LOAD' );
					}
				}
			}
		);
	}
}
