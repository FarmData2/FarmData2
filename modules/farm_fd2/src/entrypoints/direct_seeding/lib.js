import * as farmosUtil from '@libs/farmosUtil/farmosUtil';

/**
 * Compute the number of bed feet seeded in each planting.
 *
 * @param {number} bedFeet the total number of bed feet from the form.
 * @param {number} numPlantings the number of plantings (i.e. plant assets) being created.
 * @returns {number} the number of bed feet in each planting.
 */
function getBedFeetPerPlanting(bedFeet, numPlantings) {
  return bedFeet / numPlantings;
}

/**
 * Delete each record in an array, replacing each deleted record with `'undone'`.
 * Deletion is attempted for every record even if some deletions fail.
 *
 * @param {Array<Object|string>} records the records to delete.
 * @param {Function} deleteFn an async function `(record, index)` that deletes a record.
 * @throws {Error} if any of the records could not be deleted.
 */
async function deleteRecords(records, deleteFn) {
  let allDeleted = true;
  for (const [i, record] of records.entries()) {
    if (record !== 'undone') {
      try {
        await deleteFn(record, i);
        records[i] = 'undone';
      } catch (error) {
        allDeleted = false;
      }
    }
  }

  if (!allDeleted) {
    throw new Error('Unable to delete all records.');
  }
}

/**
 * Create one record for each planting, adding each to the records array as it
 * is created. If a creation fails, the records already created are deleted
 * before the error is rethrown.
 *
 * @param {number} numPlantings the number of plantings.
 * @param {Array<Object|string>} records the array to which the new records are added.
 * @param {Function} createFn an async function `(index)` that creates the record for a planting.
 * @param {Function} deleteFn an async function `(record, index)` that deletes a record.
 * @returns {Array<Object>} the records array.
 * @throws {Error} if unable to create all of the records.
 */
async function createRecords(numPlantings, records, createFn, deleteFn) {
  try {
    for (let i = 0; i < numPlantings; i++) {
      records.push(await createFn(i));
    }
  } catch (error) {
    await deleteRecords(records, deleteFn).catch(() => {});
    throw error;
  }

  return records;
}

/**
 * Create the farmOS records (assets, quantities and logs) to represent
 * a direct seeding.
 *
 * One planting is created for each selected bed, or a single planting
 * if no beds are selected. Each planting consists of a plant asset, its
 * quantities and a seeding log. The bed feet are divided evenly among the
 * plantings.
 *
 * @param {Object} formData the form data from the direct seeding form.
 * @returns {Promise} a promise that resolves when the records are successfully created.
 * The returned value is an object containing the assets, quantities and logs that
 * were sent to the server. The array entries at index `i` belong to the `i`th planting.
 * This object has the following properties:
 * ```Javascript
 * {
 *   plantAssets: [ {asset--plant}, ... ],
 *   bedFeetQuantities: [ {quantity--standard}, ... ],
 *   rowsPerBedQuantities: [ {quantity--standard}, ... ],
 *   rowFeetQuantities: [ {quantity--standard}, ... ],
 *   bedWidthQuantities: [ {quantity--standard}, ... ],
 *   seedingLogs: [ {log--seeding}, ... ],
 *   equipment: [ {asset--equipment} ],
 *   depthQuantity: {quantity--standard},
 *   speedQuantity: {quantity--standard},
 *   activityLog: {log--activity},
 * }
 * ```
 * @throws {Error} if an error occurs while creating the farmOS records.
 */
async function submitForm(formData) {
  try {
    const ops = [];
    const equipmentAssets = [];

    const plantings = formData.beds.length
      ? formData.beds.map((bed) => [bed])
      : [[]];
    const bedFeetPerPlanting = getBedFeetPerPlanting(
      formData.bedFeet,
      plantings.length
    );

    const plantAssetsArray = [];
    const bedFeetQuantitiesArray = [];
    const rowsPerBedQuantitiesArray = [];
    const rowFeetQuantitiesArray = [];
    const bedWidthQuantitiesArray = [];
    const seedingLogsArray = [];

    const deletePlantAsset = async (plantAsset) => {
      await farmosUtil.deletePlantAsset(plantAsset.id);
    };

    const deletePlantingQuantity = async (quantity, i) => {
      if (seedingLogsArray[i] !== 'undone') {
        await farmosUtil.deleteStandardQuantity(quantity.id);
      }
    };

    const deleteSeedingLog = async (seedingLog) => {
      await farmosUtil.deleteSeedingLog(seedingLog.id);
    };

    const plantAssets = {
      name: 'plantAssets',
      do: async () => {
        return await createRecords(
          plantings.length,
          plantAssetsArray,
          async () => {
            return await farmosUtil.createPlantAsset(
              formData.seedingDate,
              formData.cropName,
              formData.comment
            );
          },
          deletePlantAsset
        );
      },
      undo: async () => {
        await deleteRecords(plantAssetsArray, deletePlantAsset);
      },
    };
    ops.push(plantAssets);

    const bedFeetQuantities = {
      name: 'bedFeetQuantities',
      do: async () => {
        return await createRecords(
          plantings.length,
          bedFeetQuantitiesArray,
          async () => {
            return await farmosUtil.createStandardQuantity(
              'length',
              bedFeetPerPlanting,
              'Bed Feet',
              'FEET'
            );
          },
          deletePlantingQuantity
        );
      },
      undo: async () => {
        await deleteRecords(bedFeetQuantitiesArray, deletePlantingQuantity);
      },
    };
    ops.push(bedFeetQuantities);

    const rowsPerBedQuantities = {
      name: 'rowsPerBedQuantities',
      do: async () => {
        return await createRecords(
          plantings.length,
          rowsPerBedQuantitiesArray,
          async () => {
            return await farmosUtil.createStandardQuantity(
              'ratio',
              formData.rowsPerBed,
              'Rows/Bed',
              'ROWS/BED'
            );
          },
          deletePlantingQuantity
        );
      },
      undo: async () => {
        await deleteRecords(rowsPerBedQuantitiesArray, deletePlantingQuantity);
      },
    };
    ops.push(rowsPerBedQuantities);

    const rowFeetQuantities = {
      name: 'rowFeetQuantities',
      do: async () => {
        return await createRecords(
          plantings.length,
          rowFeetQuantitiesArray,
          async (i) => {
            return await farmosUtil.createStandardQuantity(
              'length',
              bedFeetPerPlanting * formData.rowsPerBed,
              'Row Feet',
              'FEET',
              plantAssetsArray[i],
              'increment'
            );
          },
          deletePlantingQuantity
        );
      },
      undo: async () => {
        await deleteRecords(rowFeetQuantitiesArray, deletePlantingQuantity);
      },
    };
    ops.push(rowFeetQuantities);

    const bedWidthQuantities = {
      name: 'bedWidthQuantities',
      do: async () => {
        return await createRecords(
          plantings.length,
          bedWidthQuantitiesArray,
          async () => {
            return await farmosUtil.createStandardQuantity(
              'length',
              formData.bedWidth,
              'Bed Width',
              'INCHES'
            );
          },
          deletePlantingQuantity
        );
      },
      undo: async () => {
        await deleteRecords(bedWidthQuantitiesArray, deletePlantingQuantity);
      },
    };
    ops.push(bedWidthQuantities);

    const seedingLogs = {
      name: 'seedingLogs',
      do: async () => {
        return await createRecords(
          plantings.length,
          seedingLogsArray,
          async (i) => {
            return await farmosUtil.createSeedingLog(
              formData.seedingDate,
              formData.locationName,
              plantings[i],
              ['seeding', 'seeding_direct'],
              plantAssetsArray[i],
              [
                bedFeetQuantitiesArray[i],
                rowsPerBedQuantitiesArray[i],
                rowFeetQuantitiesArray[i],
                bedWidthQuantitiesArray[i],
              ]
            );
          },
          deleteSeedingLog
        );
      },
      undo: async () => {
        await deleteRecords(seedingLogsArray, deleteSeedingLog);
      },
    };
    ops.push(seedingLogs);

    if (formData.equipment.length > 0) {
      const depthQuantity = {
        name: 'depthQuantity',
        do: async () => {
          return await farmosUtil.createStandardQuantity(
            'length',
            formData.depth,
            'Depth',
            'INCHES'
          );
        },
        undo: async (results) => {
          if (results['activityLog'] != 'undone') {
            await farmosUtil.deleteStandardQuantity(
              results['depthQuantity'].id
            );
          }
        },
      };
      ops.push(depthQuantity);

      const speedQuantity = {
        name: 'speedQuantity',
        do: async () => {
          return await farmosUtil.createStandardQuantity(
            'rate',
            formData.speed,
            'Speed',
            'MPH'
          );
        },
        undo: async (results) => {
          if (results['activityLog'] != 'undone') {
            await farmosUtil.deleteStandardQuantity(
              results['speedQuantity'].id
            );
          }
        },
      };
      ops.push(speedQuantity);

      const equipmentMap = await farmosUtil.getEquipmentNameToAssetMap();
      for (const equipmentName of formData.equipment) {
        equipmentAssets.push(equipmentMap.get(equipmentName));
      }

      const activityLog = {
        name: 'activityLog',
        do: async (results) => {
          return await farmosUtil.createSoilDisturbanceActivityLog(
            formData.seedingDate,
            formData.locationName,
            formData.beds,
            ['tillage', 'seeding_direct'],
            results.plantAssets,
            [
              results.depthQuantity,
              results.speedQuantity,
              ...results.bedFeetQuantities,
            ],
            equipmentAssets
          );
        },
        undo: async (results) => {
          await farmosUtil.deleteSoilDisturbanceActivityLog(
            results['activityLog'].id
          );
        },
      };
      ops.push(activityLog);
    }

    const result = await farmosUtil.runTransaction(ops);
    if (equipmentAssets.length > 0) {
      result['equipment'] = equipmentAssets;
    } else {
      result['equipment'] = null;
      result['depthQuantity'] = null;
      result['speedQuantity'] = null;
      result['activityLog'] = null;
    }

    return result;
  } catch (error) {
    console.error('DirectSeeding: \n' + error.message);
    console.error(error);

    let errorMsg = 'Error creating direct seeding.';

    for (const key of Object.keys(error.results)) {
      if (error.results[key] && error.results[key] != 'undone') {
        errorMsg +=
          '\n  Result of operation ' + key + ' could not be cleaned up.';
        const records = Array.isArray(error.results[key])
          ? error.results[key].filter((record) => record !== 'undone')
          : [error.results[key]];
        for (const record of records) {
          if (record.attributes && record.attributes.name) {
            errorMsg += '\n   Manually delete log or asset with:';
            errorMsg += '\n     name: ' + record.attributes.name;
            //errorMsg += '\n     uuid: ' + record.id;
          } else {
            errorMsg += '\n   May be safely ignored';
            //errorMsg += '\n     uuid: ' + record.id;
          }
        }
      }
    }

    throw Error(errorMsg, error);
  }
}
export const lib = {
  submitForm,
};
