import { lib } from './lib.js';
import * as farmosUtil from '@libs/farmosUtil/farmosUtil';

describe('Submission using the direct_seeding lib.', () => {
  let form = {
    seedingDate: '1950-01-02',
    cropName: 'BROCCOLI',
    locationName: 'ALF',
    beds: ['ALF-1', 'ALF-3'],
    bedFeet: 100,
    rowsPerBed: '3',
    bedWidth: 60,
    equipment: ['Tractor'],
    depth: 6,
    speed: 5,
    comment: 'A comment',
  };

  let bedMap = null;
  let categoryMap = null;
  let cropMap = null;
  let equipmentMap = null;
  let fieldMap = null;
  let unitMap = null;
  let results = null;

  before(() => {
    cy.restoreLocalStorage();
    cy.restoreSessionStorage();

    cy.wrap(farmosUtil.getBedNameToAssetMap()).then((map) => {
      bedMap = map;
    });

    cy.wrap(farmosUtil.getLogCategoryToTermMap()).then((map) => {
      categoryMap = map;
    });

    cy.wrap(farmosUtil.getCropNameToTermMap()).then((map) => {
      cropMap = map;
    });

    cy.wrap(farmosUtil.getEquipmentNameToAssetMap()).then((map) => {
      equipmentMap = map;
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

  it('Check the asset--plant records', () => {
    expect(results.plantAssets).to.have.length(form.beds.length);
    for (const plantAsset of results.plantAssets) {
      expect(plantAsset.type).to.equal('asset--plant');
      expect(plantAsset.attributes.name).to.equal(
        form.seedingDate + '_' + form.cropName
      );
      expect(plantAsset.attributes.notes.value).to.equal(form.comment);
      expect(plantAsset.relationships.plant_type[0].id).to.equal(
        cropMap.get(form.cropName).id
      );
      expect(plantAsset.relationships.parent).to.have.length(0);
    }
    expect(results.plantAssets[0].id).not.to.equal(results.plantAssets[1].id);
  });

  it('Check the bed feet quantity--standard records', () => {
    expect(results.bedFeetQuantities).to.have.length(form.beds.length);
    for (const bedFeetQuantity of results.bedFeetQuantities) {
      expect(bedFeetQuantity.type).to.equal('quantity--standard');
      expect(bedFeetQuantity.attributes.measure).to.equal('length');
      expect(bedFeetQuantity.attributes.value.decimal).to.equal(
        form.bedFeet / form.beds.length
      );
      expect(bedFeetQuantity.attributes.label).to.equal('Bed Feet');
      expect(bedFeetQuantity.relationships.units.id).to.equal(
        unitMap.get('FEET').id
      );
      expect(bedFeetQuantity.attributes.inventory_adjustment).to.be.null;
      expect(bedFeetQuantity.relationships.inventory_asset).to.be.null;
    }
  });

  it('Check the rows/bed quantity--standard records', () => {
    expect(results.rowsPerBedQuantities).to.have.length(form.beds.length);
    for (const rowsPerBedQuantity of results.rowsPerBedQuantities) {
      expect(rowsPerBedQuantity.type).to.equal('quantity--standard');
      expect(rowsPerBedQuantity.attributes.measure).to.equal('ratio');
      expect(rowsPerBedQuantity.attributes.value.decimal).to.equal(
        form.rowsPerBed
      );
      expect(rowsPerBedQuantity.attributes.label).to.equal('Rows/Bed');
      expect(rowsPerBedQuantity.relationships.units.id).to.equal(
        unitMap.get('ROWS/BED').id
      );
      expect(rowsPerBedQuantity.attributes.inventory_adjustment).to.be.null;
      expect(rowsPerBedQuantity.relationships.inventory_asset).to.be.null;
    }
  });

  it('Check the row feet quantity--standard records', () => {
    expect(results.rowFeetQuantities).to.have.length(form.beds.length);
    for (const [i, rowFeetQuantity] of results.rowFeetQuantities.entries()) {
      expect(rowFeetQuantity.type).to.equal('quantity--standard');
      expect(rowFeetQuantity.attributes.measure).to.equal('length');
      expect(rowFeetQuantity.attributes.label).to.equal('Row Feet');
      expect(rowFeetQuantity.attributes.value.decimal).to.equal(
        (form.bedFeet / form.beds.length) * form.rowsPerBed
      );
      expect(rowFeetQuantity.relationships.units.id).to.equal(
        unitMap.get('FEET').id
      );

      expect(rowFeetQuantity.relationships.inventory_asset.id).to.equal(
        results.plantAssets[i].id
      );
      expect(rowFeetQuantity.attributes.inventory_adjustment).to.equal(
        'increment'
      );
    }
  });

  it('Check the bed width quantity--standard records', () => {
    expect(results.bedWidthQuantities).to.have.length(form.beds.length);
    for (const bedWidthQuantity of results.bedWidthQuantities) {
      expect(bedWidthQuantity.type).to.equal('quantity--standard');
      expect(bedWidthQuantity.attributes.measure).to.equal('length');
      expect(bedWidthQuantity.attributes.value.decimal).to.equal(form.bedWidth);
      expect(bedWidthQuantity.attributes.label).to.equal('Bed Width');
      expect(bedWidthQuantity.relationships.units.id).to.equal(
        unitMap.get('INCHES').id
      );
      expect(bedWidthQuantity.attributes.inventory_adjustment).to.be.null;
      expect(bedWidthQuantity.relationships.inventory_asset).to.be.null;
    }
  });

  it('Check the log--seeding records', () => {
    expect(results.seedingLogs).to.have.length(form.beds.length);
    for (const [i, seedingLog] of results.seedingLogs.entries()) {
      expect(seedingLog.type).to.equal('log--seeding');
      expect(seedingLog.attributes.name).to.equal(
        form.seedingDate + '_ds_' + form.cropName
      );
      expect(seedingLog.attributes.timestamp).to.contain('1950-01-02');

      expect(seedingLog.relationships.location.length).to.equal(2);
      expect(seedingLog.relationships.location[0].id).to.equal(
        fieldMap.get(form.locationName).id
      );
      expect(seedingLog.relationships.location[1].id).to.equal(
        bedMap.get(form.beds[i]).id
      );

      expect(seedingLog.relationships.category.length).to.equal(2);
      expect(seedingLog.relationships.category[0].id).to.equal(
        categoryMap.get('seeding').id
      );
      expect(seedingLog.relationships.category[1].id).to.equal(
        categoryMap.get('seeding_direct').id
      );

      expect(seedingLog.relationships.asset.length).to.equal(1);
      expect(seedingLog.relationships.asset[0].id).to.equal(
        results.plantAssets[i].id
      );

      expect(seedingLog.relationships.quantity.length).to.equal(4);
      expect(seedingLog.relationships.quantity[0].id).to.equal(
        results.bedFeetQuantities[i].id
      );
      expect(seedingLog.relationships.quantity[1].id).to.equal(
        results.rowsPerBedQuantities[i].id
      );
      expect(seedingLog.relationships.quantity[2].id).to.equal(
        results.rowFeetQuantities[i].id
      );
      expect(seedingLog.relationships.quantity[3].id).to.equal(
        results.bedWidthQuantities[i].id
      );
    }
  });

  it('Check the depth quantity--standard', () => {
    expect(results.depthQuantity.type).to.equal('quantity--standard');
    expect(results.depthQuantity.attributes.measure).to.equal('length');
    expect(results.depthQuantity.attributes.value.decimal).to.equal(form.depth);
    expect(results.depthQuantity.attributes.label).to.equal('Depth');
    expect(results.depthQuantity.relationships.units.id).to.equal(
      unitMap.get('INCHES').id
    );
    expect(results.depthQuantity.relationships.inventory_asset).to.be.null;
    expect(results.depthQuantity.attributes.inventory_adjustment).to.be.null;
  });

  it('Check the speed quantity--standard', () => {
    expect(results.speedQuantity.type).to.equal('quantity--standard');
    expect(results.speedQuantity.attributes.measure).to.equal('rate');
    expect(results.speedQuantity.attributes.value.decimal).to.equal(form.speed);
    expect(results.speedQuantity.attributes.label).to.equal('Speed');
    expect(results.speedQuantity.relationships.units.id).to.equal(
      unitMap.get('MPH').id
    );
    expect(results.speedQuantity.relationships.inventory_asset).to.be.null;
    expect(results.speedQuantity.attributes.inventory_adjustment).to.be.null;
  });

  it('Check the soil disturbance log--activity', () => {
    expect(results.activityLog.type).to.equal('log--activity');
    expect(results.activityLog.attributes.name).to.equal(
      form.seedingDate + '_sd_' + form.locationName
    );
    expect(results.activityLog.attributes.timestamp).to.contain('1950-01-02');

    expect(results.activityLog.relationships.location.length).to.equal(3);
    expect(results.activityLog.relationships.location[0].id).to.equal(
      fieldMap.get(form.locationName).id
    );
    expect(results.activityLog.relationships.location[1].id).to.equal(
      bedMap.get(form.beds[0]).id
    );
    expect(results.activityLog.relationships.location[2].id).to.equal(
      bedMap.get(form.beds[1]).id
    );

    expect(results.activityLog.relationships.asset.length).to.equal(2);
    expect(results.activityLog.relationships.asset[0].id).to.equal(
      results.plantAssets[0].id
    );
    expect(results.activityLog.relationships.asset[1].id).to.equal(
      results.plantAssets[1].id
    );

    expect(results.activityLog.relationships.category.length).to.equal(2);
    expect(results.activityLog.relationships.category[0].id).to.equal(
      categoryMap.get('tillage').id
    );
    expect(results.activityLog.relationships.category[1].id).to.equal(
      categoryMap.get('seeding_direct').id
    );

    expect(results.activityLog.relationships.quantity.length).to.equal(4);
    expect(results.activityLog.relationships.quantity[0].id).to.equal(
      results.depthQuantity.id
    );
    expect(results.activityLog.relationships.quantity[1].id).to.equal(
      results.speedQuantity.id
    );
    expect(results.activityLog.relationships.quantity[2].id).to.equal(
      results.bedFeetQuantities[0].id
    );
    expect(results.activityLog.relationships.quantity[3].id).to.equal(
      results.bedFeetQuantities[1].id
    );

    expect(results.activityLog.relationships.equipment.length).to.equal(1);
    expect(results.activityLog.relationships.equipment[0].id).to.equal(
      equipmentMap.get(form.equipment[0]).id
    );
  });
});
