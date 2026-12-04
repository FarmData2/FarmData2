/*
 * Utility functions for getting and working with harvests.
 */

import dayjs from 'dayjs';
import { getFarmOSInstance } from './farmosUtil.core.js';
import {
  getCropIdToTermMap,
  getCropNameToTermMap,
} from './farmosUtil.crops.js';
import {
  getPlantingLocationObjects,
  getLogCategoryObjects,
  getQuantityObjects,
} from './farmosUtil.utilities.js';
import { getUnitIdToTermMap } from './farmosUtil.units.js';

/**
 * Create a new harvest log (`log--harvest`) for a harvest.
 *
 * @param {string} harvestDate the date of the harvest.
 * @param {string} locationName the name of the location where the harvest occurred.
 * @param {Array<string>} bedNames the names of the bed(s) where the harvest occurred.
 * @param {Object} plantAsset the plant asset that was harvested.
 * @param {Array<Object>} [quantities] an array of quantity objects.
 * @returns {Object} the new harvest log.
 * @throws {Error} if unable to create the harvest log.
 *
 * @category Harvest
 */
export async function createHarvestLog(
  harvestDate,
  locationName,
  bedNames = [],
  plantAsset,
  quantities
) {
  const locationsArray = await getPlantingLocationObjects([
    locationName,
    ...bedNames,
  ]);
  const logCategoriesArray = await getLogCategoryObjects(['harvest']);
  const quantitiesArray = getQuantityObjects(quantities);

  const cropIdToTermMap = await getCropIdToTermMap();
  const logName =
    dayjs(harvestDate).format('YYYY-MM-DD') +
    '_ha_' +
    cropIdToTermMap.get(plantAsset.relationships.plant_type[0].id).attributes
      .name;

  const harvestLogData = {
    type: 'log--harvest',
    attributes: {
      name: logName,
      timestamp: dayjs(harvestDate).format(),
      status: 'done',
    },
    relationships: {
      location: locationsArray,
      asset: [{ type: 'asset--plant', id: plantAsset.id }],
      category: logCategoriesArray,
      quantity: quantitiesArray,
    },
  };

  const farm = await getFarmOSInstance();
  const harvestLog = farm.log.create(harvestLogData);
  await farm.log.send(harvestLog);

  return harvestLog;
}

/**
 * Get the harvest log with the specified id.
 *
 * @param {string} harvestLogId the id of the harvest log.
 * @returns {Object} the harvest log with the specified id.
 * @throws {Error} if unable to get the harvest log.
 *
 * @category Harvest
 */
export async function getHarvestLog(harvestLogId) {
  const farm = await getFarmOSInstance();
  const results = await farm.log.fetch({
    filter: { type: 'log--harvest', id: harvestLogId },
  });
  return results.data[0];
}

/**
 * Delete the harvest log with the specified id.
 *
 * @param {string} harvestLogId the id of the harvest log.
 * @returns {Object} the response from the server.
 * @throws {Error} if unable to delete the harvest log.
 *
 * @category Harvest
 */
export async function deleteHarvestLog(harvestLogId) {
  const farm = await getFarmOSInstance();
  try {
    const result = await farm.log.delete('harvest', harvestLogId);
    return result;
  } catch (error) {
    console.error('deleteHarvestLog:');
    console.error('  Unable to delete harvest log with id: ' + harvestLogId);
    console.error(error.message);
    console.error(error);
    throw error;
  }
}

/**
 * Get the possible harvest units for a crop.
 *
 * The returned object has the format:
 * ```Javascript
 * {
 *   base_harvest_unit: 'unit name',
 *   conversion_units: ['unit name 1', 'unit name 2', ...],
 *   conversions: new Map([['unit name 1', factor1], ['unit name 2', factor2], ...]),
 * }
 * ```
 * `base_harvest_unit` is the name of the crop's default harvest unit
 * (`fd2_harvest_unit`). `conversion_units` contains the names of the crop's
 * additional harvest units (`fd2_unit_conversions`). `conversions` maps the
 * name of each additional harvest unit to its conversion factor.
 *
 * A conversion factor is the number of the additional harvest unit that is
 * equal to 1 of the base harvest unit. For example, for `CARROT` the base
 * harvest unit is `BUNCH` and the factor for `POUND` is `1.75`, so
 * 1 `BUNCH` = 1.75 `POUND`.
 *
 * If the crop has no additional harvest units, `conversion_units` is an
 * empty array and `conversions` is an empty `Map`.
 *
 * @param {string} cropName the name of the crop.
 * @returns {Object} an object containing the harvest units and conversion factors for the crop.
 * @throws {Error} if the crop name is invalid or unable to fetch the crops or units.
 *
 * @category Harvest
 */
export async function getHarvestUnits(cropName) {
  const cropNameToTermMap = await getCropNameToTermMap();
  const crop = cropNameToTermMap.get(cropName);

  if (!crop) {
    console.error('getHarvestUnits: Invalid crop name: ' + cropName);
    throw new Error('Invalid crop name: ' + cropName);
  }

  const unitIdToTermMap = await getUnitIdToTermMap();
  const conversionUnits = crop.relationships.fd2_unit_conversions;

  return {
    base_harvest_unit: unitIdToTermMap.get(
      crop.relationships.fd2_harvest_unit.id
    ).attributes.name,
    conversion_units: conversionUnits.map(
      (unit) => unitIdToTermMap.get(unit.id).attributes.name
    ),
    conversions: new Map(
      conversionUnits.map((unit) => [
        unitIdToTermMap.get(unit.id).attributes.name,
        Number(unit.meta.factor),
      ])
    ),
  };
}
