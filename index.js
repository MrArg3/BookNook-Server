import express from "express";

// const express = require('express');
const app = express()
const port = 7000

app.get('/', (req, res) => {
  res.send('Hello Friend!')
})

app.listen(port, () => {
  console.log(`Example app listening on port ${port}`)
})