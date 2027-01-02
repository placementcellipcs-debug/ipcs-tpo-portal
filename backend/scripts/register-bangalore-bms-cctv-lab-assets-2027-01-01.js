'use strict';

require('dotenv').config({ path: require('path').resolve(__dirname, '../.env'), quiet: true });
const mysql = require('mysql2/promise');

const branchName = 'Bangalore';
const locationRoom = 'BMS & CCTV Lab';
const locationArea = 'LAB';
const locationId = 'BGL-LOC-20270101-11';
const importPrefix = 'BGL-20270101-BMSCCTV-';
const categoryId = 'BMS';

const typeDefinitions = [
  { id: 'BMS-SC03-T06', subcategoryId: 'BMS-SC03', name: 'Digital camera' },
  { id: 'BMS-SC04-T05', subcategoryId: 'BMS-SC04', name: 'Hard disk' },
  { id: 'BMS-SC05-T05', subcategoryId: 'BMS-SC05', name: 'Access control system' },
  { id: 'BMS-SC05-T06', subcategoryId: 'BMS-SC05', name: 'Video door phone (VDP)' },
  { id: 'BMS-SC06-T05', subcategoryId: 'BMS-SC06', name: 'Intruder alarm system' },
  { id: 'BMS-SC07-T07', subcategoryId: 'BMS-SC07', name: 'Fire alarm system' },
];

const inventory = [
  { name: 'Intruder system', typeId: 'BMS-SC06-T05', quantity: 1 },
  { name: 'Fire alarm', typeId: 'BMS-SC07-T07', quantity: 1 },
  { name: 'NVR', typeId: 'BMS-SC04-T01', quantity: 1 },
  { name: 'DVR', typeId: 'BMS-SC04-T02', quantity: 1 },
  { name: 'Analog camera', typeId: 'BMS-SC03-T05', quantity: 3 },
  { name: 'Digital camera', typeId: 'BMS-SC03-T06', quantity: 3 },
  { name: 'Access control system', typeId: 'BMS-SC05-T05', quantity: 1 },
  { name: 'VDP', typeId: 'BMS-SC05-T06', quantity: 1 },
  { name: 'Monitor', typeId: 'BMS-SC04-T03', quantity: 3 },
  { name: 'PoE switch', typeId: 'BMS-SC08-T01', quantity: 1 },
  { name: 'Hard disk', typeId: 'BMS-SC04-T05', quantity: 3 },
  { name: 'Intruder Honeywell', typeId: 'BMS-SC06-T05', quantity: 1, brand: 'Honeywell' },
];

const registerColumns = [
  'Asset_ID','Record_Type','Asset_Name','Category_ID','Category','Subcategory_ID','Subcategory','Asset_Type_ID','Asset_Type',
  'Branch','Location','Tracking_Mode','Quantity','Minimum_Quantity','Status','Condition','Brand','Model','Serial_Number',
  'Purchase_Date','Purchase_Cost','Vendor','Invoice_Number','Warranty_End','Created_By','Timestamp','Updated_By','Updated_At',
  'Legacy_Source','Legacy_Row_Number','Legacy_Category','Legacy_Subcategory','Legacy_Item_Type','Legacy_Data_JSON',
];

(async () => {
  const db = await mysql.createConnection({
    host: process.env.MYSQL_HOST,
    port: Number(process.env.MYSQL_PORT || 3306),
    database: process.env.MYSQL_DATABASE,
    user: process.env.MYSQL_USER,
    password: process.env.MYSQL_PASSWORD,
    connectTimeout: 20000,
    ssl: String(process.env.MYSQL_SSL).toLowerCase() === 'true' ? { rejectUnauthorized: true } : undefined,
  });

  try {
    const [[branch]] = await db.execute('SELECT Branch FROM Branches WHERE LOWER(Branch)=LOWER(?) LIMIT 1', [branchName]);
    if (!branch) throw new Error('Bangalore branch is missing from Branches.');

    const [[existingLocation]] = await db.execute(
      'SELECT Location_ID,Location_Name FROM Asset_Locations_V3 WHERE LOWER(Branch)=LOWER(?) AND LOWER(Room)=LOWER(?) LIMIT 1',
      [branch.Branch, locationRoom],
    );
    if (existingLocation) throw new Error(`Location already exists (${existingLocation.Location_ID}); stopped for review.`);
    const [[locationIdCollision]] = await db.execute('SELECT Location_ID FROM Asset_Locations_V3 WHERE Location_ID=? LIMIT 1', [locationId]);
    if (locationIdCollision) throw new Error(`Location ID ${locationId} is already in use.`);

    const neededTypeIds = [...new Set(inventory.map(item => item.typeId))];
    const typeIdsToCheck = [...new Set([...neededTypeIds, ...typeDefinitions.map(type => type.id)])];
    const [typeRows] = await db.query(
      `SELECT Asset_Type_ID,Category_ID,Category_Name,Subcategory_ID,Subcategory_Name,Asset_Type_Name,Status FROM Asset_Type_Master_V3 WHERE Asset_Type_ID IN (${typeIdsToCheck.map(() => '?').join(',')})`,
      typeIdsToCheck,
    );
    const types = new Map(typeRows.map(row => [row.Asset_Type_ID, row]));
    for (const item of inventory) {
      if (!types.has(item.typeId) && !typeDefinitions.some(type => type.id === item.typeId)) {
        throw new Error(`Missing asset type ${item.typeId} for ${item.name}.`);
      }
    }
    for (const type of typeDefinitions) {
      if (types.has(type.id)) throw new Error(`Asset type ID ${type.id} already exists; stopped for review.`);
    }

    const subcategoryIds = [...new Set([
      ...typeDefinitions.map(type => type.subcategoryId),
      ...typeRows.map(type => type.Subcategory_ID),
    ])];
    const [subcategoryRows] = await db.query(
      `SELECT Subcategory_ID,Category_ID,Subcategory_Name,Status FROM Asset_Subcategory_Master_V3 WHERE Subcategory_ID IN (${subcategoryIds.map(() => '?').join(',')})`,
      subcategoryIds,
    );
    const subcategories = new Map(subcategoryRows.map(row => [row.Subcategory_ID, row]));
    for (const definition of typeDefinitions) {
      const subcategory = subcategories.get(definition.subcategoryId);
      if (!subcategory || subcategory.Category_ID !== categoryId || String(subcategory.Status).toLowerCase() !== 'active') {
        throw new Error(`Missing or inactive BMS subcategory ${definition.subcategoryId}.`);
      }
    }

    const [categoryRows] = await db.execute(
      "SELECT Category_ID,Category_Name FROM Asset_Category_Master_V3 WHERE Category_ID=? AND LOWER(Status)='active' LIMIT 1",
      [categoryId],
    );
    const category = categoryRows[0];
    if (!category) throw new Error('Active BMS category is missing.');

    const [prefixRows] = await db.execute('SELECT Asset_ID FROM Asset_Register_V3 WHERE Asset_ID LIKE ?', [`${importPrefix}%`]);
    if (prefixRows.length) throw new Error('This import prefix already exists; stopped to prevent duplicate stock.');

    for (const id of neededTypeIds) {
      const row = types.get(id);
      if (row && String(row.Status).toLowerCase() !== 'active') throw new Error(`Asset type ${id} is not active.`);
    }

    const timestamp = new Date();
    const locationName = `${locationRoom} (${locationArea})`;
    await db.beginTransaction();
    try {
      await db.execute(
        'INSERT INTO Asset_Locations_V3 (Location_ID,Branch_ID,Branch,Building,Floor,Room,Area,Location_Name,Status,Created_At,Legacy_Source,Legacy_Row_Number) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
        [locationId, branch.Branch, branch.Branch, 'Main', '1', locationRoom, locationArea, locationName, 'ACTIVE', timestamp, 'User-provided Bangalore BMS & CCTV Lab inventory', '11'],
      );

      for (const definition of typeDefinitions) {
        const subcategory = subcategories.get(definition.subcategoryId);
        await db.execute(
          'INSERT INTO Asset_Type_Master_V3 (Asset_Type_ID,Category_ID,Category_Name,Subcategory_ID,Subcategory_Name,Asset_Type_Name,Type,Status) VALUES (?,?,?,?,?,?,?,?)',
          [definition.id, category.Category_ID, category.Category_Name, subcategory.Subcategory_ID, subcategory.Subcategory_Name, definition.name, 'ASSET', 'ACTIVE'],
        );
        types.set(definition.id, {
          Asset_Type_ID: definition.id,
          Category_ID: category.Category_ID,
          Category_Name: category.Category_Name,
          Subcategory_ID: subcategory.Subcategory_ID,
          Subcategory_Name: subcategory.Subcategory_Name,
          Asset_Type_Name: definition.name,
          Status: 'ACTIVE',
        });
      }

      for (let index = 0; index < inventory.length; index += 1) {
        const item = inventory[index];
        const type = types.get(item.typeId);
        const subcategory = subcategories.get(type.Subcategory_ID);
        const assetId = `${importPrefix}${String(index + 1).padStart(3, '0')}`;
        const values = [
          assetId,'ASSET',item.name,category.Category_ID,category.Category_Name,subcategory.Subcategory_ID,subcategory.Subcategory_Name,
          type.Asset_Type_ID,type.Asset_Type_Name,branch.Branch,locationName,'QUANTITY',item.quantity,0,'AVAILABLE','NEW',item.brand || '', '',
          '','','','','','', 'User-provided inventory import',timestamp,'User-provided inventory import',timestamp,
          'User-provided Bangalore BMS & CCTV Lab inventory',String(index + 1),category.Category_Name,subcategory.Subcategory_Name,
          type.Asset_Type_Name,JSON.stringify({ importedOn: '2027-01-01', room: locationRoom, source: 'user-provided Bangalore BMS & CCTV Lab inventory' }),
        ];
        await db.execute(
          `INSERT INTO Asset_Register_V3 (${registerColumns.map(name => `\`${name}\``).join(',')}) VALUES (${registerColumns.map(() => '?').join(',')})`,
          values,
        );
      }
      await db.commit();
    } catch (error) {
      await db.rollback();
      throw error;
    }

    const [[verified]] = await db.execute(
      'SELECT COUNT(*) AS records,COALESCE(SUM(Quantity),0) AS units,COUNT(DISTINCT Asset_Type_ID) AS types FROM Asset_Register_V3 WHERE Asset_ID LIKE ?',
      [`${importPrefix}%`],
    );
    const expectedUnits = inventory.reduce((sum, item) => sum + item.quantity, 0);
    if (Number(verified.records) !== inventory.length || Number(verified.units) !== expectedUnits) {
      throw new Error(`Import verification mismatch: ${JSON.stringify(verified)}`);
    }
    console.log(JSON.stringify({
      branch: branch.Branch,
      location: locationName,
      recordsAdded: Number(verified.records),
      unitsAdded: Number(verified.units),
      newAssetTypesAdded: typeDefinitions.length,
      items: inventory.map(item => ({ name: item.name, quantity: item.quantity })),
    }));
  } finally {
    await db.end();
  }
})().catch(error => {
  console.error('BANGALORE_BMS_CCTV_ASSET_IMPORT_FAILED:', error.code || error.message);
  process.exit(1);
});
