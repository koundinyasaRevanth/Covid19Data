const express = require("express");
const app = express();

// database connection
const { open } = require("sqlite");

// require path
const path = require("path");
const dbPath = path.join(__dirname, "covid19India.db");

// driver to communicate with database
const sqlite3 = require("sqlite3");
const { request } = require("http");

// middleware to parse JSON request bodies
app.use(express.json());

let db = null;

const initializeDbAndServer = async () => {
    try {
        db = await open({
            filename: dbPath,
            driver: sqlite3.Database,
        });

        // Enable foreign key enforcement (SQLite disables it by default)
        await db.exec("PRAGMA foreign_keys = ON;");

        // Create the database schema
        await db.exec(`
            CREATE TABLE IF NOT EXISTS state (
                state_id INTEGER PRIMARY KEY AUTOINCREMENT,
                state_name TEXT,
                population INTEGER
            );

            CREATE TABLE IF NOT EXISTS district (
                district_id INTEGER PRIMARY KEY AUTOINCREMENT,
                district_name TEXT,
                state_id INTEGER,
                cases INTEGER,
                cured INTEGER,
                active INTEGER,
                deaths INTEGER,
                FOREIGN KEY (state_id) REFERENCES state (state_id)
            );
        `);


        // insert the data on table 
        const stateCount = await db.get(`SELECT COUNT(*) AS count FROM state`)


        if(stateCount.count === 0){
            await db.run(`
        INSERT INTO state (state_id, state_name, population) 
            VALUES
                (1, 'Andhra Pradesh', 49577103),
                (2, 'Karnataka', 61095297),
                (3, 'Tamil Nadu', 72147030),
                (4, 'Maharashtra', 112374333),
                (5, 'Kerala', 33406061);
            
         INSERT INTO district (district_id, district_name, state_id, cases, cured, active, deaths) 
            VALUES
                (101, 'Anantapur', 1, 1200, 1100, 80, 20),
                (102, 'Chittoor', 1, 1500, 1400, 70, 30),
                (201, 'Bengaluru Urban', 2, 5000, 4700, 200, 100),
                (202, 'Mysuru', 2, 800, 750, 40, 10),
                (301, 'Chennai', 3, 6000, 5600, 300, 100),
                (302, 'Coimbatore', 3, 2000, 1900, 80, 20),
                (401, 'Mumbai', 4, 9000, 8500, 400, 100),
                (402, 'Pune', 4, 4000, 3800, 150, 50),
                (501, 'Ernakulam', 5, 1500, 1400, 80, 20),
                (502, 'Thiruvananthapuram', 5, 1800, 1700, 70, 30);    
            
                `)
        }

     app.listen(3000, () => {
            console.log("Server is Running with http://localhost:3000");
        });
    } catch (e) {
        console.log(`DB ERROR: ${e.message}`);
        process.exit(1);
    }
};

initializeDbAndServer();




// convert state DB OBJECT TO RESPONSE OBJECT 

const stateDbObjectToResponseObject = (dbObject) => ({
    stateId:  dbObject.state_id,
    stateName: dbObject.state_name,
    population: dbObject.population,
})


// convert district DB object to response object

const districtDbObjectToResponseObject = (dbObject) => ({
    districtId: dbObject.district_id,
    districtName: dbObject.district_name,
    stateId: dbObject.state_id,
    cases: dbObject.cases,
    cured: dbObject.cured,
    active: dbObject.active,
    deaths: dbObject.deaths,
});




// API 1 get all states 

app.get("/states/", async(request,response)=>{
     const states = await db.all(`SELECT * FROM state`);
     response.send(states.map(stateDbObjectToResponseObject));
})




// API 2 get a state by ID
app.get("/states/:stateId/", async(request,response)=>{
    const{stateId} = request.params;

    const query = `
    SELECT * FROM state WHERE state_id = ?
    `;
    const state = await db.get(query,[stateId])
    if(!state){
        return response.status(404).json({ error: "State not found"});
    }

    response.send(stateDbObjectToResponseObject(state))

})



// API 3 Create a District

app.post("/districts/", async(request,response)=>{
      const {districtName,stateId,cases,cured,active,deaths}= request.body;

      const query = `
      INSERT INTO district (district_name,state_id,cases,cured,active,deaths)
      VALUES
        (?,?,?,?,?,?)
      WHERE district_id = ?  
      `;

      await db.run(query,[districtName,stateId,cases,cured,active,deaths])
     
      response.send("District Successfully Added")
})



// API 4 get district by ID
app.get("/districts/:districtId/", async(request,response)=>{
     const {districtId}= request.params;

     const query = `
     SELECT * FROM district WHERE district_id = ?
     `;

    const district = await db.get(query,[districtId]);
    if(!district) {
        return response.status(404).json({error: "District not found"})
    }
     response.send(districtDbObjectToResponseObject(district))
})



// API 5 delete district


app.delete("/districts/:districtId/", async(request,response)=>{
     const {districtId}= request.params;

     const query = `
     DELETE FROM district WHERE district_id = ?
     `;

     await db.run(query,[districtId]);

     response.send("District Removed")
})




// API 6 update district

app.put("/districts/:districtId/", async(request,response)=>{
     const {districtId}= request.params;
    const{districtName,stateId,cases,cured,active,deaths}= request.body;

    const query = `
    UPDATE district 
    SET 
        district_name = ?,state_id = ?,cases = ? ,cured = ? ,active = ? ,deaths = ? 
    
    WHERE district_id = ?    
        
    `;

    await db.run(query,[districtId,districtName,stateId,cases,cured,active,deaths]);

    response.send("District Details Updated")
})



// API 7 get state statistics

app.get("/states/:stateId/stats/", async(request,response)=>{
     const {stateId}= request.params


     const query = `
     SELECT SUM(cases), SUM(cured), SUM(active), SUM(deaths) 
     FROM district 
     WHERE state_id = ?
     `;

      const stats = await db.get(query,[stateId])
      response.send({
        totalCases: stats['SUM(cases)'],
        totalCured: stats['SUM(cured)'],
        totalActive: stats['SUM(active)'],
        totalDeaths: stats['SUM(deaths)'],
      })
})



// API 8  Get State Name of a District

app.get("/districts/:districtId/details/", async(request,response)=>{
     const{districtId} = request.params;

     const query = `
     SELECT state_name 
     FROM state
     NATURAL JOIN district
     WHERE district_id = ?
     `;

      const state = await db.get(query,[districtId])

      response.send({stateName:state.state_name})
})





