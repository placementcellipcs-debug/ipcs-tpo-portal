'use strict';
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env'), quiet: true });
const mysql = require('mysql2/promise');

const importPrefix = 'BGL-20261217-AUTO-';
const locationRoom = 'Automation Lab';
const locationArea = 'LAB';
const classifications = {
  monitor: ['IT', 'IT-SC03', 'IT-SC03-T01', 'Monitor'],
  desktop: ['IT', 'IT-SC01', 'IT-SC01-T01', 'Desktop PC'],
  keyboard: ['IT', 'IT-SC03', 'IT-SC03-T02', 'Keyboard'],
  mouse: ['IT', 'IT-SC03', 'IT-SC03-T03', 'Mouse'],
  wifiDongle: ['IT', 'IT-SC05', 'IT-SC05-T05', 'Wi-Fi dongle'],
  servoPanel: ['AUT', 'AUT-SC07', 'AUT-SC07-T12', 'Servo control panel'],
  servoMotor: ['AUT', 'AUT-SC05', 'AUT-SC05-T06', 'Servo motor'],
  plcPanel: ['AUT', 'AUT-SC07', 'AUT-SC07-T02', 'PLC panel'],
  vfdPanel: ['AUT', 'AUT-SC07', 'AUT-SC07-T03', 'VFD panel'],
  controlPanel: ['AUT', 'AUT-SC07', 'AUT-SC07-T13', 'Control panel'],
  plc: ['AUT', 'AUT-SC01', 'AUT-SC01-T01', 'PLC'],
  acMotor: ['AUT', 'AUT-SC05', 'AUT-SC05-T01', 'AC motor'],
  hmi: ['AUT', 'AUT-SC02', 'AUT-SC02-T01', 'HMI touch panel'],
};
const makeItem = (name, key, quantity = 1, brand = '', model = '') => {
  const [categoryId, subcategoryId, typeId, typeName] = classifications[key];
  return { name, categoryId, subcategoryId, typeId, typeName, quantity, brand, model };
};
const inventory = [
  makeItem('Monitor', 'monitor', 14),
  makeItem('HP EliteDesk 800 Desktop PC', 'desktop', 14, 'HP', 'EliteDesk 800; Intel Core i5 6th Gen; 256 GB'),
  makeItem('Keyboard', 'keyboard', 14),
  makeItem('Mouse', 'mouse', 14),
  makeItem('Wi-Fi dongle', 'wifiDongle'),
  makeItem('Schneider servo panel', 'servoPanel', 1, 'Schneider'),
  makeItem('Servo motor', 'servoMotor'),
  makeItem('DVP 12 SE PLC panel', 'plcPanel', 1, 'Delta', 'DVP 12 SE'),
  makeItem('S7-1200 PLC panel', 'plcPanel', 1, 'Siemens', 'S7-1200'),
  makeItem('S7-300 PLC panel', 'plcPanel', 1, 'Siemens', 'S7-300'),
  makeItem('FX3G40M PLC panel', 'plcPanel', 1, 'Mitsubishi', 'FX3G40M'),
  makeItem('MicroLogix 1200 PLC panel', 'plcPanel', 1, 'Allen-Bradley', 'MicroLogix 1200'),
  makeItem('FC 51 VFD panel', 'vfdPanel', 1, 'Danfoss', 'FC 51'),
  makeItem('SINAMICS V20 VFD panel', 'vfdPanel', 1, 'Siemens', 'SINAMICS V20'),
  makeItem('Control panel', 'controlPanel'),
  makeItem('CP1E PLC panel', 'plcPanel', 1, 'Omron', 'CP1E'),
  makeItem('PAC M340 PLC', 'plc', 1, 'Schneider', 'PAC M340'),
  makeItem('PM564 PLC', 'plc', 1, 'ABB', 'PM564'),
  makeItem('HP motor', 'acMotor', 3, 'HP'),
  makeItem('Delta HMI', 'hmi', 1, 'Delta'),
  makeItem('Siemens HMI', 'hmi', 1, 'Siemens'),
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
    const [[branchRow]] = await db.execute("SELECT Branch FROM Branches WHERE LOWER(Branch)='bangalore' LIMIT 1");
    if (!branchRow) throw new Error('Bangalore branch is missing from Branches.');
    const branch = branchRow.Branch;
    const [[location]] = await db.execute(
      'SELECT Location_ID,Location_Name FROM Asset_Locations_V3 WHERE Branch=? AND LOWER(Room)=LOWER(?) LIMIT 1',
      [branch, locationRoom],
    );
    if (!location) throw new Error('Automation Lab does not exist as a registered Bangalore asset location.');

    const categoryIds = [...new Set(inventory.map(item => item.categoryId))];
    const subcategoryIds = [...new Set(inventory.map(item => item.subcategoryId))];
    const typeIds = [...new Set(inventory.map(item => item.typeId))];
    const [categoryRows] = await db.query(
      `SELECT Category_ID,Category_Name FROM Asset_Category_Master_V3 WHERE LOWER(Status)='active' AND Category_ID IN (${categoryIds.map(() => '?').join(',')})`, categoryIds,
    );
    const categories = new Map(categoryRows.map(row => [row.Category_ID, row]));
    const [subcategoryRows] = await db.query(
      `SELECT Subcategory_ID,Category_ID,Subcategory_Name FROM Asset_Subcategory_Master_V3 WHERE LOWER(Status)='active' AND Subcategory_ID IN (${subcategoryIds.map(() => '?').join(',')})`, subcategoryIds,
    );
    const subcategories = new Map(subcategoryRows.map(row => [row.Subcategory_ID, row]));
    for (const item of inventory) {
      if (!categories.has(item.categoryId) || subcategories.get(item.subcategoryId)?.Category_ID !== item.categoryId) {
        throw new Error(`Missing active category or subcategory for ${item.name}.`);
      }
    }
    const [typeRows] = await db.query(
      `SELECT Asset_Type_ID,Category_ID,Category_Name,Subcategory_ID,Subcategory_Name,Asset_Type_Name,Type,Status FROM Asset_Type_Master_V3 WHERE Asset_Type_ID IN (${typeIds.map(() => '?').join(',')})`, typeIds,
    );
    const types = new Map(typeRows.map(row => [row.Asset_Type_ID, row]));
    const missing = typeIds.filter(id => !types.has(id));
    const missingAllowed = new Set(['IT-SC05-T05','AUT-SC07-T12','AUT-SC07-T13']);
    if (missing.some(id => !missingAllowed.has(id))) throw new Error(`A required asset type is missing unexpectedly: ${missing.join(', ')}`);
    const [existingPrefixRows] = await db.execute('SELECT Asset_ID FROM Asset_Register_V3 WHERE Asset_ID LIKE ?', [`${importPrefix}%`]);
    if (existingPrefixRows.length) throw new Error('This import ID prefix already exists. Stopped to avoid duplicate asset records.');

    const timestamp = new Date();
    await db.beginTransaction();
    try {
      for (const id of missing) {
        const item = inventory.find(row => row.typeId === id);
        const category = categories.get(item.categoryId);
        const subcategory = subcategories.get(item.subcategoryId);
        await db.execute(
          'INSERT INTO Asset_Type_Master_V3 (Asset_Type_ID,Category_ID,Category_Name,Subcategory_ID,Subcategory_Name,Asset_Type_Name,Type,Status) VALUES (?,?,?,?,?,?,?,?)',
          [id, category.Category_ID, category.Category_Name, subcategory.Subcategory_ID, subcategory.Subcategory_Name, item.typeName, 'ASSET', 'ACTIVE'],
        );
        types.set(id, { Asset_Type_ID: id, Asset_Type_Name: item.typeName, Status: 'ACTIVE' });
      }
      for (let index = 0; index < inventory.length; index += 1) {
        const item = inventory[index];
        const category = categories.get(item.categoryId);
        const subcategory = subcategories.get(item.subcategoryId);
        const type = types.get(item.typeId);
        if (String(type.Status || '').toLowerCase() !== 'active') throw new Error(`Asset type ${item.typeName} is not active.`);
        const assetId = `${importPrefix}${String(index + 1).padStart(4, '0')}`;
        const locationName = location.Location_Name || `${locationRoom} (${locationArea})`;
        const values = [
          assetId,'ASSET',item.name,item.categoryId,category.Category_Name,item.subcategoryId,subcategory.Subcategory_Name,
          item.typeId,type.Asset_Type_Name,branch,locationName,'QUANTITY',item.quantity,0,'AVAILABLE','NEW',item.brand,item.model,
          '','','','','','', 'Manual inventory import',timestamp,'Manual inventory import',timestamp,'User-provided inventory',
          String(index + 1),category.Category_Name,subcategory.Subcategory_Name,item.typeName,
          JSON.stringify({ importedOn: '2026-12-17', room: locationRoom, source: 'user-provided Bangalore Automation Lab inventory' }),
        ];
        const sql = `INSERT INTO Asset_Register_V3 (${registerColumns.map(name => `\`${name}\``).join(',')}) VALUES (${registerColumns.map(() => '?').join(',')})`;
        await db.execute(sql, values);
      }
      await db.commit();
    } catch (error) {
      await db.rollback();
      throw error;
    }

    const [verified] = await db.execute(
      'SELECT COUNT(*) AS records,COALESCE(SUM(Quantity),0) AS units,COUNT(DISTINCT Asset_Type_ID) AS types FROM Asset_Register_V3 WHERE Asset_ID LIKE ?',
      [`${importPrefix}%`],
    );
    const result = verified[0];
    if (Number(result.records) !== inventory.length || Number(result.units) !== inventory.reduce((sum, item) => sum + item.quantity, 0)) {
      throw new Error(`Import verification mismatch: ${JSON.stringify(result)}`);
    }
    console.log(JSON.stringify({ branch, location: locationRoom, recordsAdded: Number(result.records), unitsAdded: Number(result.units), newTypesAdded: missing.length, assets: inventory.map(item => ({ name: item.name, quantity: item.quantity, type: item.typeName })) }));
  } finally {
    await db.end();
  }
})().catch(error => {
  console.error('BANGALORE_AUTOMATION_ASSET_IMPORT_FAILED:', error.code || error.message);
  process.exit(1);
});
