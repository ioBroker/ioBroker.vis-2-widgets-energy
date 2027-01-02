const assert = require('node:assert');
const helper = require('@iobroker/vis-2-widgets-testing');
const adapterName = require('../package.json').name.split('.').pop();
const { components } = require('../io-package.json').common.visWidgets.vis2energyWidgets;

describe('vis-2-widgets-energy', () => {
    before(async function (){
        this.timeout(180000);
        // install js-controller, web and vis-2-beta
        await helper.startIoBroker();
        await helper.startBrowser(process.env.CI === 'true' ? 'new' : false);
        await helper.createProject();

        // open widgets
        await helper.palette.openWidgetSet(null, adapterName);
        await helper.screenshot(null, '02_widgets_opened');
    });

    it('Check all widgets', async function (){
        this.timeout(60000);
        const widgets = await helper.palette.getListOfWidgets(null, adapterName);
        // If vis-2 cannot load the widget set, the palette only shows its name and the loop below has nothing to do:
        // the test passed without a single widget
        assert.strictEqual(
            widgets.length,
            components.length,
            `The palette shows ${widgets.length} of ${components.length} widgets: ${widgets.join(', ')}`,
        );
        for (let w = 0; w < widgets.length; w++) {
            const wid = await helper.palette.addWidget(null, widgets[w], 5000);
            await helper.screenshot(null, `10_${widgets[w]}`);
            await helper.view.deleteWidget(null, wid);
        }
    });

    after(async function () {
        this.timeout(5000);
        await helper.stopBrowser();
        return helper.stopIoBroker();
    });
});