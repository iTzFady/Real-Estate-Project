
# Real Estate Application

This application is intended for Real Estate companies and people, built with React native expo, NodeJS, MongoDB



## Run Locally

Clone the project

```bash
  git clone https://github.com/iTzFady/Real-Estate-Project
```

Now, You have 2 folders, one for the frontend and one for the backend to run the frontend

Go to the project directory

```bash
  cd real-estate-app
```

Install dependencies

```bash
  npm install
```

Start the server

```bash
  npx expo start
```

And Now we must run the backend

Go to the project directory

```bash
  cd real-estate-backend
```

Install dependencies

```bash
  npm install
```

Start the server

```bash
  node app.js
```


## Environment Variables

To run this project's backend, you will need to add the following environment variables to your .env file

`JWT_SECRET`

`MONGO_URL`

`PORT`

`BASE_URL`



To run this project's frontend, you will need to add the following environment variables to your .env.local file

`EXPO_PUBLIC_API_URL`
# Real Estate Application

This application is intended for Real Estate companies and people


# AUTH
 ## POST /auth/register
 Register a new user.
 ### Body (JSON)- name: string- email: string- password: string
 ### Responses- 201 { message: "User Registered", code: "USER_REGISTERED" }- 400 { error: "Email already in use", code: "EMAIL_ALREADY_USED" }--
## POST /auth/login
 Login user and receive JWT token.
 ### Body- email- password
 ### Responses- 200 { token, user: { id, name, role }, code: "LOGIN_SUCCESSFUL" }- 401 { error: "Wrong email or password", code: "INVALID_CREDENTIALS" }--
## GET /auth/profile
 Requires Authorization header: Bearer .
 ### Response
 User profile object.--
## GET /auth/verify
 Validates token.
 ### Response- 200 { valid: true }--
# DEVELOPERS
 ## POST /developers
 Create developer.
 Multipart required.
 ### Form-Data- name: string- description: string- logo: file (required)
 ### Response- 201 Developer object--
## GET /developers
 List developers.
 Populates projectCount, projects.--
## GET /developers/:id
 Get single developer.
 ### Params
- id: ObjectId
 ### Responses- 200 Developer object- 404 Developer not found--
## PUT /developers/:id
 Update developer.--
## DELETE /developers/:id
 Deletes developer.
 ### Response- 204 No Content--
# PROJECTS
 ## POST /projects
 Create project.
 Multipart required.
 ### Form-Data- name- developer- zone- description- image (required)--
## GET /projects
 List projects.
 Populates developer, zone, units, unitCount.--
## GET /projects/:id
 Get project.--
## PUT /projects/:id
 Update project.--
## DELETE /projects/:id
 Delete project.--
# UNITS
 ## POST /units
 Create unit.
 Multipart required.
 ### Form-Data- title- description- project- developer- zone- price- latitude (required)- longitude (required)- image (required)--
## GET /units
Optional filters:- developerId- zoneId
 Populates project, developer, zone.--
## GET /units/search
 Search nearby units.
 ### Query Parameters- userLat (required)- userLng (required)- radius: default 10km- page: default 1- limit: default 20 (max 100)
 ### Response
 {
 meta: { page, limit, total },
 data: [
 { title, distanceKm, ... }
 ]
 }--
## GET /units/:id
 Get unit by ID.--
## PUT /units/:id
 Update unit.
 Supports updating coordinates if latitude + longitude provided.--
## DELETE /units/:id
 Remove unit.--
# ZONES
 ## POST /zones
 Create zone.
 Multipart.
 ### Form-Data- name- description- city- region- image (required)--
## GET /zones
 List zones with projectCount + unitCount.--
## GET /zones/:id
 Get zone.--
## PUT /zones/:id
 Update zone.--
## DELETE /zones/:id
 Remove zone
