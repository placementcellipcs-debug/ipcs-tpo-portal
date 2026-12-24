'use strict';
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env'), quiet: true });
const mysql = require('mysql2/promise');
const inventory = [
['Cabin 2','OFFICE','ELE','ELE-SC03','ELE-SC03-T05','CEILING FAN','Ceiling Fan',1],
['Cabin 2','OFFICE','ELE','ELE-SC03','ELE-SC03-T06','CEILING LIGHT','Ceiling Light',2],
['Cabin 2','OFFICE','FUR','FUR-SC02','FUR-SC02-T02','Office chair','Grey Rolling Chair',3],
['Cabin 2','OFFICE','ELE','ELE-SC02','ELE-SC02-T02','Electrical socket','2-Pin Plug Point',1],
['Cabin 2','OFFICE','ELE','ELE-SC02','ELE-SC02-T02','Electrical socket','Single-Pin Plug Point',1],
['Cabin 2','OFFICE','ELE','ELE-SC02','ELE-SC02-T02','Electrical socket','3-Pin Plug Point',1],
['Cabin 2','OFFICE','ELE','ELE-SC02','ELE-SC02-T01','Modular switch','Wall Switch',4],
['Cabin 2','OFFICE','IT','IT-SC09','IT-SC09-T01','CAMERA','Camera',1],
['Cabin 3','OFFICE','ELE','ELE-SC03','ELE-SC03-T05','CEILING FAN','Ceiling Fan',1],
['Cabin 3','OFFICE','ELE','ELE-SC03','ELE-SC03-T06','CEILING LIGHT','Ceiling Light',2],
['Cabin 3','OFFICE','IT','IT-SC09','IT-SC09-T01','CAMERA','Camera',1],
['Cabin 3','OFFICE','ELE','ELE-SC02','ELE-SC02-T02','Electrical socket','Single-Pin Plug Point',1],
['Cabin 3','OFFICE','FUR','FUR-SC02','FUR-SC02-T01','Office table','Manager Table',1],
['Cabin 3','OFFICE','FUR','FUR-SC02','FUR-SC02-T02','Office chair','Grey Rolling Chair',4],
['Cabin 3','OFFICE','ELE','ELE-SC02','ELE-SC02-T02','Electrical socket','3-Pin Plug Point',1],
['Cabin 3','OFFICE','GEN','GEN-SC04','BGL-IMP-TYPE-20261215-02','Curtain','Window Curtain',1],
['Conference Room 1','OFFICE','ELE','ELE-SC03','ELE-SC03-T06','CEILING LIGHT','Ceiling Light',6],
['Conference Room 1','OFFICE','FUR','FUR-SC02','FUR-SC02-T02','Office chair','Grey Chair',11],
['Conference Room 1','OFFICE','ELE','ELE-SC02','ELE-SC02-T02','Electrical socket','3-Pin Plug Point',4],
['Conference Room 1','OFFICE','ELE','ELE-SC02','ELE-SC02-T02','Electrical socket','2-Pin Plug Point',1],
['Conference Room 1','OFFICE','IT','IT-SC09','IT-SC09-T01','CAMERA','Camera',1],
['Conference Room 1','OFFICE','FUR','FUR-SC05','FUR-SC05-T01','Conference table','Conference Table (Small)',1],
['Conference Room 1','OFFICE','ELE','ELE-SC03','ELE-SC03-T05','CEILING FAN','Ceiling Fan',1],
['Embedded Lab','LAB','ELE','ELE-SC03','ELE-SC03-T06','CEILING LIGHT','Ceiling Light',12],
['Embedded Lab','LAB','BMS','BMS-SC02','BGL-IMP-TYPE-20261215-05','Wall fan','Wall Fan',3],
['Embedded Lab','LAB','FUR','FUR-SC04','BGL-IMP-TYPE-20261216-01','TV','TV',1],
['Embedded Lab','LAB','FUR','FUR-SC04','BGL-IMP-TYPE-20261216-02','Whiteboard','White Board',1],
['Embedded Lab','LAB','FUR','FUR-SC02','FUR-SC02-T01','Office table','Long Study Table',5],
['Embedded Lab','LAB','FUR','FUR-SC02','FUR-SC02-T02','Office chair','Black Chair',36],
['Embedded Lab','LAB','FUR','FUR-SC02','FUR-SC02-T02','Office chair','Blue Rolling Chair',3],
['Embedded Lab','LAB','FUR','FUR-SC04','FUR-SC04-T04','Notice board','Notice Board',1],
['Embedded Lab','LAB','ELE','ELE-SC02','ELE-SC02-T02','Electrical socket','Single-Pin Plug Point',7],
['Embedded Lab','LAB','ELE','ELE-SC02','ELE-SC02-T02','Electrical socket','2-Pin Plug Point',42],
['Embedded Lab','LAB','ELE','ELE-SC02','ELE-SC02-T01','Modular switch','Wall Switch',2],
['Embedded Lab','LAB','IT','IT-SC09','IT-SC09-T01','CAMERA','Camera',1],
['Embedded Lab','LAB','GEN','GEN-SC04','BGL-IMP-TYPE-20261215-02','Curtain','Window Curtain',3],
].map(([room,area,categoryId,subcategoryId,typeId,type,name,quantity]) => ({room,area,categoryId,subcategoryId,typeId,type,name,quantity}));
const roomIds = { 'Cabin 2':'BGL-LOC-20261216-07', 'Cabin 3':'BGL-LOC-20261216-08', 'Conference Room 1':'BGL-LOC-20261216-09', 'Embedded Lab':'BGL-LOC-20261216-10' };
const importPrefix = 'BGL-20261216-';
const columns = ['Asset_ID','Record_Type','Asset_Name','Category_ID','Category','Subcategory_ID','Subcategory','Asset_Type_ID','Asset_Type','Branch','Location','Tracking_Mode','Quantity','Minimum_Quantity','Status','Condition','Brand','Model','Serial_Number','Purchase_Date','Purchase_Cost','Vendor','Invoice_Number','Warranty_End','Created_By','Timestamp','Updated_By','Updated_At','Legacy_Source','Legacy_Row_Number','Legacy_Category','Legacy_Subcategory','Legacy_Item_Type','Legacy_Data_JSON'];
(async () => {
 const db = await mysql.createConnection({ host:process.env.MYSQL_HOST, port:Number(process.env.MYSQL_PORT||3306), database:process.env.MYSQL_DATABASE, user:process.env.MYSQL_USER, password:process.env.MYSQL_PASSWORD, connectTimeout:20000, ssl:String(process.env.MYSQL_SSL).toLowerCase()==='true'?{rejectUnauthorized:true}:undefined });
 try {
  const [[branchRow]] = await db.execute("SELECT Branch FROM Branches WHERE LOWER(Branch)='bangalore' LIMIT 1");
  if (!branchRow) throw new Error('Bangalore branch is missing from the branch directory.');
  const branch = branchRow.Branch;
  const ids = [...new Set(inventory.map(item=>item.categoryId))];
  const [categoryRows] = await db.execute(`SELECT Category_ID,Category_Name FROM Asset_Category_Master_V3 WHERE LOWER(Status)='active' AND Category_ID IN (${ids.map(()=>'?').join(',')})`, ids);
  const categories = new Map(categoryRows.map(row=>[row.Category_ID,row]));
  const subIds = [...new Set(inventory.map(item=>item.subcategoryId))];
  const [subRows] = await db.execute(`SELECT Subcategory_ID,Category_ID,Subcategory_Name FROM Asset_Subcategory_Master_V3 WHERE LOWER(Status)='active' AND Subcategory_ID IN (${subIds.map(()=>'?').join(',')})`, subIds);
  const subcategories = new Map(subRows.map(row=>[row.Subcategory_ID,row]));
  for (const item of inventory) if (!categories.has(item.categoryId) || !subcategories.has(item.subcategoryId) || subcategories.get(item.subcategoryId).Category_ID !== item.categoryId) throw new Error(`Missing active classification for ${item.name}.`);
  const typeIds = [...new Set(inventory.map(item=>item.typeId))];
  const [existingTypes] = await db.execute(`SELECT Asset_Type_ID,Asset_Type_Name FROM Asset_Type_Master_V3 WHERE LOWER(Status)='active' AND Asset_Type_ID IN (${typeIds.map(()=>'?').join(',')})`, typeIds);
  const types = new Map(existingTypes.map(row=>[row.Asset_Type_ID,row]));
  const missingTypes = typeIds.filter(id=>!types.has(id));
  if (missingTypes.some(id=>!['BGL-IMP-TYPE-20261216-01','BGL-IMP-TYPE-20261216-02'].includes(id))) throw new Error(`An existing asset type is missing: ${missingTypes.join(', ')}`);
  const rooms = [...new Set(inventory.map(item=>item.room))];
  const [existingLocations] = await db.execute(`SELECT Location_ID,Room FROM Asset_Locations_V3 WHERE Branch=? AND LOWER(Room) IN (${rooms.map(()=>'?').join(',')})`, [branch,...rooms.map(room=>room.toLowerCase())]);
  const locationMap = new Map(existingLocations.map(row=>[row.Room.toLowerCase(),row.Location_ID]));
  const [duplicateIds] = await db.execute('SELECT Asset_ID FROM Asset_Register_V3 WHERE Asset_ID LIKE ?', [importPrefix+'%']);
  if (duplicateIds.length) throw new Error('Import IDs already exist; stopping to avoid duplicate assets.');
  await db.beginTransaction();
  try {
   for (const id of missingTypes) {
    const item=inventory.find(row=>row.typeId===id), category=categories.get(item.categoryId), subcategory=subcategories.get(item.subcategoryId);
    await db.execute('INSERT INTO Asset_Type_Master_V3 (Asset_Type_ID,Category_ID,Category_Name,Subcategory_ID,Subcategory_Name,Asset_Type_Name,Type,Status) VALUES (?,?,?,?,?,?,?,?)', [id,category.Category_ID,category.Category_Name,subcategory.Subcategory_ID,subcategory.Subcategory_Name,item.type,'ASSET','ACTIVE']);
    types.set(id,{Asset_Type_ID:id,Asset_Type_Name:item.type});
   }
   for (const room of rooms) {
    if (locationMap.has(room.toLowerCase())) { roomIds[room]=locationMap.get(room.toLowerCase()); continue; }
    const item=inventory.find(row=>row.room===room), id=roomIds[room];
    await db.execute('INSERT INTO Asset_Locations_V3 (Location_ID,Branch_ID,Branch,Building,Floor,Room,Area,Location_Name,Status,Created_At,Legacy_Source,Legacy_Row_Number) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)', [id,branch,branch,'Main','1',room,item.area,`${room} (${item.area})`,'ACTIVE',new Date(),'Manual inventory import',id.slice(-2)]);
   }
   for (let index=0; index<inventory.length; index++) {
    const item=inventory[index], category=categories.get(item.categoryId), subcategory=subcategories.get(item.subcategoryId), type=types.get(item.typeId), stamp=new Date(), assetId=importPrefix+String(index+1).padStart(4,'0');
    const values=[assetId,'ASSET',item.name,item.categoryId,category.Category_Name,item.subcategoryId,subcategory.Subcategory_Name,item.typeId,type.Asset_Type_Name,branch,`${item.room} (${item.area})`,'QUANTITY',item.quantity,0,'AVAILABLE','NEW','','','','','','','','','Manual inventory import',stamp,'Manual inventory import',stamp,'Manual inventory import',String(index+1),category.Category_Name,subcategory.Subcategory_Name,item.type,JSON.stringify({importedOn:'2026-12-16',room:item.room,source:'user provided branch inventory'})];
    const insertSql = 'INSERT INTO Asset_Register_V3 (' + columns.map(name => '`' + name + '`').join(',') + ') VALUES (' + columns.map(() => '?').join(',') + ')';
    await db.execute(insertSql, values);
   }
   await db.commit();
  } catch(error) { await db.rollback(); throw error; }
  const [verified] = await db.execute('SELECT COUNT(*) records,COALESCE(SUM(Quantity),0) units,COUNT(DISTINCT Location) rooms FROM Asset_Register_V3 WHERE Asset_ID LIKE ?', [importPrefix+'%']);
  console.log(JSON.stringify({branch,locations:rooms.length,typesAdded:missingTypes.length,recordsAdded:inventory.length,unitsAdded:inventory.reduce((sum,item)=>sum+item.quantity,0),verified:verified[0],roomNames:rooms}));
 } finally { await db.end(); }
})().catch(error=>{console.error('BANGALORE_ASSET_IMPORT_FAILED:',error.code||error.message);process.exit(1);});
