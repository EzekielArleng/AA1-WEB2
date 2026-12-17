
const express = require('express');
const path = require('path');
const app = express();
const port = 5000;

// Configurações
app.use(express.static(path.join(__dirname, 'public')));
app.use(express.urlencoded({ extended: true }));

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Página inicial
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public/html/index.html'));
});

// Login
app.post('/main', (req, res) => {
    const { email, pass } = req.body;

    if (email && pass && email === pass) {
        res.sendFile(path.join(__dirname, 'public/html/main.html'));
    } else {
        res.status(401).send("Credenciais inválidas.");
    }
});

// Página da corrida
app.post('/corrida', (req, res) => {
    const {
        origin,
        dest,
        distance,
        price,
        duration
    } = req.body;

    res.render('corrida', {
        origin,
        dest,
        distance,
        price,
        duration
    });
});

app.listen(port, () => {
    console.log(`Listening on port ${port}`);
});
