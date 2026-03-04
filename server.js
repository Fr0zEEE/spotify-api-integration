import express from 'express';
import dotenv from 'dotenv';
import cors from 'cors';

const app = express()

app.use(cors());
dotenv.config();

const PORT = process.env.PORT || 3000

const client_id = process.env.CLIENT_ID
const client_secret = process.env.CLIENT_SECRET
const redirect_uri = process.env.REDIRECT_URI

let accessToken = ''
let refreshToken = ''

app.get('/', (req, res) => {
    res.send('Hi!')
})

app.get('/login', (req, res) => {
    const scope = 'user-read-playback-state user-read-currently-playing'
    const url = 'https://accounts.spotify.com/authorize' + 
    '?client_id=' + client_id +
    '&response_type=code' + 
    '&redirect_uri=' + redirect_uri +
    '&scope=' + scope
    //&state
    res.redirect(url)
})

app.get('/callback', async (req, res) => {
    const code = req.query.code
    if (!code){
        console.log('Missing Code')
        return res.status(500).send('Authorization Error')
    }
    const response = await fetch('https://accounts.spotify.com/api/token', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'Authorization': 'Basic ' + (Buffer.from(client_id + ':' + client_secret).toString('base64'))
        },
        body: `grant_type=authorization_code&code=${code}&redirect_uri=${redirect_uri}`
    })
    const data = await response.json()
    console.log(data)
    if (!response.ok) {
        return res.status(400).json({
        error: 'Token exchange failed',
        details: data
    })
    }
    accessToken = data.access_token
    refreshToken = data.refresh_token
    
    // Get UserID
    const userResponse = await fetch("https://api.spotify.com/v1/me", {
    headers: {
        "Authorization": "Bearer " + accessToken
    }
    })

    const userData = await userResponse.json()

    console.log(userData)
    const allowedUserId = process.env.ALLOWED_SPOTIFY_ID

    if (userData.id !== allowedUserId) {
        console.log("Unauthorized user tried to login:", userData.id)
        return res.status(403).send("You are not allowed to use this application")
    }
    res.redirect('https://davidkirakosian.com')
})

app.post('/refresh', async (req, res) => {
    if (!refreshToken) {
        return res.status(400).send('No refresh token')
    }
    const response = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Authorization': 'Basic ' + (Buffer.from(client_id + ':' + client_secret).toString('base64'))},
        body: `grant_type=refresh_token&refresh_token=${refreshToken}`
    })
    const data = await response.json()
    if (data.refresh_token) {
        refreshToken = data.refresh_token
        accessToken = data.access_token
    }
    res.json(data)
})

app.get('/current', async(req, res) => {
    if (!accessToken) {
        return res.status(401).send('Not authenticated')
    }
    const response = await fetch('https://api.spotify.com/v1/me/player/currently-playing', {
    headers: {
        'Authorization': 'Bearer ' + accessToken},
    })
        if (!response.ok) {
        return res.status(response.status).json({
            error: 'Spotify API error'
        })
    }
    if (response.status === 204) {
        return res.json({
            message: 'Nothing playing'
        })
    }
    const song = await response.json()
    if (!song || !song.item) {
        return res.json({ message: 'Nothing playing' })
    }
    const title = song.item.name
    const artists = song.item.artists.map(a => a.name).join(', ')
    res.json({title, artists})
})

app.listen(PORT, () => console.log(`Server running on: http://localhost:${PORT}`))