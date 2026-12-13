import { lib } from './lib.js';
import * as farmosUtil from '@libs/farmosUtil/farmosUtil';

describe('Submit w/o equipment using the direct_seeding lib.', () => {
  /*
   * Create a form object that has the same format as the data.form
   * object used in the tray_seeding entry point.  This will be passed
   * to the lib functions as if it is coming from the tray seeding
   * entry point as a submission.
   */
  let form = {
    seedingDate: '1950-01-02',
    cropName: 'BROCCOLI',
    locationName: 'A',
    beds: [],
    bedFeet: 100,
    rowsPerBed: '3',
    bedWidth: 60,
    equipment: [],
    depth: 0,
    speed: 0,
    araea: 0,
    comment: 'A comment',
  };

  let categoryMap = null;
  let cropMap = null;
  let fieldMap = null;
  let unitMap = null;
  let results = null;

  before(() => {
    cy.restoreLocalStorage();
    cy.restoreSessionStorage();

    cy.wrap(farmosUtil.getLogCategoryToTermMap()).then((map) => {
      categoryMap = map;
    });

    cy.wrap(farmosUtil.getCropNameToTermMap()).then((map) => {
      cropMap = map;
    });

    cy.wrap(farmosUtil.getFieldNameToAssetMap()).then((map) => {
      fieldMap = map;
    });

    cy.wrap(farmosUtil.getUnitToTermMap()).then((map) => {
      unitMap = map;
    });

    cy.wrap(lib.submitForm(form), { timeout: 10000 }).then((res) => {
      results = res;
    });
  });

  beforeEach(() => {
    cy.restoreLocalStorage();
    cy.restoreSessionStorage();
  });

  afterEach(() => {
    cy.saveLocalStorage();
    cy.saveSessionStorage();
  });

  it('Check the asset--plant', () => {
    expect(results.plantAssets).to.have.length(1);
    expect(results.plantAssets[0].type).to.equal('asset--plant');
    expect(results.plantAssets[0].attributes.name).to.equal(
      form.seedingDate + '_' + form.cropName
    );
    expect(results.plantAssets[0].attributes.notes.value).to.equal(
      form.comment
    );
    expect(results.plantAssets[0].relationships.plant_type[0].id).to.equal(
      cropMap.get(form.cropName).id
    );
    expect(results.plantAssets[0].relationships.parent).to.have.length(0);
  });

  it('Check the bed feet quantity--standard', () => {
    expect(results.bedFeetQuantities).to.have.length(1);
    expect(results.bedFeetQuantities[0].type).to.equal('quantity--standard');
    expect(results.bedFeetQuantities[0].attributes.measure).to.equal('length');
    expect(results.bedFeetQuantities[0].attributes.value.decimal).to.equal(
      form.bedFeet
    );
    expect(results.bedFeetQuantities[0].attributes.label).to.equal('Bed Feet');
    expect(results.bedFeetQuantities[0].relationships.units.id).to.equal(
      unitMap.get('FEET').id
    );
    expect(results.bedFeetQuantities[0].attributes.inventory_adjustment).to.be
      .null;
    expect(results.bedFeetQuantities[0].relationships.inventory_asset).to.be
      .null;
  });

  it('Check the rows/bed quantity--standard', () => {
    expect(results.rowsPerBedQuantities).to.have.length(1);
    expect(results.rowsPerBedQuantities[0].type).to.equal('quantity--standard');
    expect(results.rowsPerBedQuantities[0].attributes.measure).to.equal(
      'ratio'
    );
    expect(results.rowsPerBedQuantities[0].attributes.value.decimal).to.equal(
      form.rowsPerBed
    );
    expect(results.rowsPerBedQuantities[0].attributes.label).to.equal(
      'Rows/Bed'
    );
    expect(results.rowsPerBedQuantities[0].relationships.units.id).to.equal(
      unitMap.get('ROWS/BED').id
    );
    expect(results.rowsPerBedQuantities[0].attributes.inventory_adjustment).to
      .be.null;
    expect(results.rowsPerBedQuantities[0].relationships.inventory_asset).to.be
      .null;
  });

  it('Check the row feet quantity--standard', () => {
    expect(results.rowFeetQuantities).to.have.length(1);
    expect(results.rowFeetQuantities[0].type).to.equal('quantity--standard');
    expect(results.rowFeetQuantities[0].attributes.measure).to.equal('length');
    expect(results.rowFeetQuantities[0].attributes.label).to.equal('Row Feet');
    expect(results.rowFeetQuantities[0].attributes.value.decimal).to.equal(
      form.bedFeet * form.rowsPerBed
    );
    expect(results.rowFeetQuantities[0].relationships.units.id).to.equal(
      unitMap.get('FEET').id
    );

    expect(
      results.rowFeetQuantities[0].relationships.inventory_asset.id
    ).to.equal(results.plantAssets[0].id);
    expect(
      results.rowFeetQuantities[0].attributes.inventory_adjustment
    ).to.equal('increment');
  });

  it('Check the bed width quantity--standard', () => {
    expect(results.bedWidthQuantities).to.have.length(1);
    expect(results.bedWidthQuantities[0].type).to.equal('quantity--standard');
    expect(results.bedWidthQuantities[0].attributes.measure).to.equal('length');
    expect(results.bedWidthQuantities[0].attributes.value.decimal).to.equal(
      form.bedWidth
    );
    expect(results.bedWidthQuantities[0].attributes.label).to.equal(
      'Bed Width'
    );
    expect(results.bedWidthQuantities[0].relationships.units.id).to.equal(
      unitMap.get('INCHES').id
    );
    expect(results.bedWidthQuantities[0].attributes.inventory_adjustment).to.be
      .null;
    expect(results.bedWidthQuantities[0].relationships.inventory_asset).to.be
      .null;
  });

  it('Check the log--seeding', () => {
    expect(results.seedingLogs).to.have.length(1);
    expect(results.seedingLogs[0].type).to.equal('log--seeding');
    expect(results.seedingLogs[0].attributes.name).to.equal(
      form.seedingDate + '_ds_' + form.cropName
    );
    expect(results.seedingLogs[0].attributes.timestamp).to.contain(
      '1950-01-02'
    );

    expect(results.seedingLogs[0].relationships.location.length).to.equal(1);
    expect(results.seedingLogs[0].relationships.location[0].id).to.equal(
      fieldMap.get(form.locationName).id
    );

    expect(results.seedingLogs[0].relationships.category.length).to.equal(2);
    expect(results.seedingLogs[0].relationships.category[0].id).to.equal(
      categoryMap.get('seeding').id
    );
    expect(results.seedingLogs[0].relationships.category[1].id).to.equal(
      categoryMap.get('seeding_direct').id
    );

    expect(results.seedingLogs[0].relationships.asset[0].id).to.equal(
      results.plantAssets[0].id
    );

    expect(results.seedingLogs[0].relationships.quantity.length).to.equal(4);
    expect(results.seedingLogs[0].relationships.quantity[0].id).to.equal(
      results.bedFeetQuantities[0].id
    );
    expect(results.seedingLogs[0].relationships.quantity[1].id).to.equal(
      results.rowsPerBedQuantities[0].id
    );
    expect(results.seedingLogs[0].relationships.quantity[2].id).to.equal(
      results.rowFeetQuantities[0].id
    );
    expect(results.seedingLogs[0].relationships.quantity[3].id).to.equal(
      results.bedWidthQuantities[0].id
    );
  });

  it('Check soil disturbance activity log not created', () => {
    expect(results.depthQuantity).to.be.null;
    expect(results.speedQuantity).to.be.null;
    expect(results.activityLog).to.be.null;
  });
});
