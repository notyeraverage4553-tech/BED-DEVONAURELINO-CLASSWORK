require('dotenv').config();

const express = require('express');
const sql = require('mssql');
const Joi = require('joi');
const app = express();

app.use(express.json());

const dbConfig = {
    server: process.env.DB_SERVER,
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    options: { trustServerCertificate: true }
};

const copySchema = Joi.object({
    isbn: Joi.string().length(10).required(),
    copyNo: Joi.number().integer().min(1).required()
});

app.get('/', (req, res) => {
    res.send('Welcome to the Book Category API');
    });

app.get('/categories', (req, res) => {
res.json([
{ id: 1, name: 'Fiction' },
{ id: 2, name: 'Non-Fiction' },
{ id: 3, name: 'Biography' }
    ]);
});


app.get('/publishers', async (req, res) => {
    let connection;
    try {
        connection = await sql.connect(dbConfig);
        const request = connection.request();
        const result = await request.query('SELECT PublisherID, Name FROM Publisher');
        res.status(200).json(result.recordset);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    } finally {
        if (connection) await connection.close();
    }
});


app.get('/publishers/:id', async (req, res) => {
    const publisherId = parseInt(req.params.id);
    if (isNaN(publisherId)) {
        return res.status(400).json({ error: 'Invalid id' });
    }
    let connection;
    try {
        connection = await sql.connect(dbConfig);
        const request = connection.request();
        request.input('id', publisherId);
        const result = await request.query(
            'SELECT PublisherID, Name FROM Publisher WHERE PublisherID = @id'
        );
        if (result.recordset.length === 0) {
            return res.status(404).json({ error: 'Not found' });
        }
        res.status(200).json(result.recordset[0]);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    } finally {
        if (connection) await connection.close();
    }
});

app.post('/publishers', async (req, res) => {
    let connection;
    try {
        connection = await sql.connect(dbConfig);
        const request = connection.request();
        request.input('id', req.body.id);
        request.input('name', req.body.name);
        const result = await request.query(
            `INSERT INTO Publisher (PublisherID, Name)
             OUTPUT INSERTED.*
             VALUES (@id, @name)`
        );
        res.status(201).json(result.recordset[0]);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    } finally {
        if (connection) await connection.close();
    }
});

app.put('/publishers/:id', async (req, res) => {
    const publisherId = parseInt(req.params.id);
    if (isNaN(publisherId)) {
        return res.status(400).json({ error: 'Invalid id' });
    }
    let connection;
    try {
        connection = await sql.connect(dbConfig);
        const request = connection.request();
        request.input('id', publisherId);
        request.input('name', req.body.name);
        const result = await request.query(
            'UPDATE Publisher SET Name = @name WHERE PublisherID = @id'
        );
        if (result.rowsAffected[0] === 0) {
            return res.status(404).json({ error: 'Not found' });
        }
        res.status(200).json({ updated: true });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    } finally {
        if (connection) await connection.close();
    }
});

// Start Session 6 from here:
app.delete('/publishers/:id', async (req, res) => {
    const publisherId = parseInt(req.params.id);
    if (isNaN(publisherId)) {
        return res.status(400).json({ error: 'Invalid id' });
    }
    let connection;
    try {
        connection = await sql.connect(dbConfig);
        const request = connection.request();
        request.input('id', publisherId);
        const result = await request.query(
            'DELETE FROM Publisher WHERE PublisherID = @id'
        );
        if (result.rowsAffected[0] === 0) {
            return res.status(404).json({ error: 'Not found' });
        }
        res.status(204).send();
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    } finally {
        if (connection) await connection.close();
    }
});

/*
app.get('/books', async (req, res) => {
    let connection;
    try {
        connection = await sql.connect(dbConfig);
        const result = await connection.request().query(
            'SELECT ISBN, Title, YearPublish, PublisherID, BookCat FROM Book'
        );
        res.status(200).json(result.recordset);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    } finally {
        if (connection) await connection.close();
    }
});
    this section is comments as it stays unchanged from OAL 6 to OAL 9. OAL 10 will have you replace it with the following:
*/ 

app.get('/books', async (req, res) => {
    const { title } = req.query;
    let connection;
    try {
        connection = await sql.connect(dbConfig);
        const request = connection.request();
        let query = 'SELECT ISBN, Title, YearPublish, PublisherID, BookCat FROM Book';
        if (title) {
            query += " WHERE Title LIKE '%' + @title + '%'";
            request.input('title', sql.VarChar(200), title);
        }
        const result = await request.query(query);
        res.status(200).json(result.recordset);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Server error' });
    } finally {
        if (connection) await connection.close();
    }
});
// ^ This portion is what you replace the old OAL 6 section with.

app.get('/books/:isbn', async (req, res) => {
    let connection;
    try {
        connection = await sql.connect(dbConfig);
        const request = connection.request();
        request.input('isbn', sql.Char(10), req.params.isbn);
        const result = await request.query(
            'SELECT ISBN, Title, YearPublish, PublisherID, BookCat FROM Book WHERE ISBN = @isbn'
        );
        if (result.recordset.length === 0) {
            return res.status(404).json({ error: 'Not found' });
        }
        res.status(200).json(result.recordset[0]);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    } finally {
        if (connection) await connection.close();
    }
});

app.post('/books', async (req, res) => {
    const { isbn, title, yearPublish, publisherId, bookCat, authorId } = req.body;
    let connection;
    let transaction;
    try {
        connection = await sql.connect(dbConfig);
        transaction = new sql.Transaction(connection);
        await transaction.begin();

        const bookRequest = transaction.request();
        bookRequest.input('isbn', sql.Char(10), isbn);
        bookRequest.input('title', sql.VarChar(200), title);
        bookRequest.input('yearPublish', sql.Char(4), yearPublish);
        bookRequest.input('publisherId', sql.SmallInt, publisherId);
        bookRequest.input('bookCat', sql.Char(2), bookCat);
        const bookResult = await bookRequest.query(
            'INSERT INTO Book (ISBN, Title, YearPublish, PublisherID, BookCat) ' +
            'OUTPUT INSERTED.* VALUES (@isbn, @title, @yearPublish, @publisherId, @bookCat)'
        );

        const authorRequest = transaction.request();
        authorRequest.input('isbn', sql.Char(10), isbn);
        authorRequest.input('authorId', sql.SmallInt, authorId);
        await authorRequest.query(
            'INSERT INTO BookAuthor (ISBN, AuthorID) VALUES (@isbn, @authorId)'
        );

        await transaction.commit();
        res.status(201).json(bookResult.recordset[0]);
    } catch (err) {
        console.error(err);
        if (transaction) {
            try {
                await transaction.rollback();
            } catch (rollbackErr) {
                console.error(rollbackErr);
            }
        }
        res.status(500).json({ error: 'Database error' });
    } finally {
        if (connection) await connection.close();
    }
});
// End of OAL 6

// Session 7 OAL starts here:
app.get('/books/:isbn/copies/:copyNo', async (req, res) => {
    let connection;
    try {
        connection = await sql.connect(dbConfig);
        const request = connection.request();
        request.input('isbn', sql.Char(10), req.params.isbn);
        request.input('copyNo', sql.TinyInt, req.params.copyNo);
        const result = await request.query(
            'SELECT ISBN, CopyNo, RentalRate, Status FROM BookCopy ' +
            'WHERE ISBN = @isbn AND CopyNo = @copyNo'
        );
        if (result.recordset.length === 0) {
            return res.status(404).json({ error: 'Not found' });
        }
        res.status(200).json(result.recordset[0]);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    } finally {
        if (connection) await connection.close();
    }
});

app.put('/books/:isbn/copies/:copyNo', async (req, res) => {
    let connection;
    try {
        connection = await sql.connect(dbConfig);
        const request = connection.request();
        request.input('isbn', sql.Char(10), req.params.isbn);
        request.input('copyNo', sql.TinyInt, req.params.copyNo);
        request.input('rentalRate', sql.SmallMoney, req.body.rentalRate);
        const result = await request.query(
            'UPDATE BookCopy SET RentalRate = @rentalRate OUTPUT INSERTED.* ' +
            'WHERE ISBN = @isbn AND CopyNo = @copyNo'
        );
        if (result.rowsAffected[0] === 0) {
            return res.status(404).json({ error: 'Not found' });
        }
        res.status(200).json(result.recordset[0]);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    } finally {
        if (connection) await connection.close();
    }
});

app.delete('/books/:isbn/copies/:copyNo', async (req, res) => {
    let connection;
    try {
        connection = await sql.connect(dbConfig);
        const request = connection.request();
        request.input('isbn', sql.Char(10), req.params.isbn);
        request.input('copyNo', sql.TinyInt, req.params.copyNo);
        const result = await request.query(
            'DELETE FROM BookCopy WHERE ISBN = @isbn AND CopyNo = @copyNo'
        );
        if (result.rowsAffected[0] === 0) {
            return res.status(404).json({ error: 'Not found' });
        }
        res.status(204).send();
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Database error' });
    } finally {
        if (connection) await connection.close();
    }
});
// End of OAL 7

// Start of OAL 8:
async function checkAvailable(isbn, copyNo) {
    let connection;
    try {
        connection = await sql.connect(dbConfig);
        const result = await connection.request()
            .input('isbn', sql.Char(10), isbn)
            .input('copyNo', sql.TinyInt, copyNo)
            .query('SELECT Status FROM BookCopy WHERE ISBN = @isbn AND CopyNo = @copyNo');
        if (result.recordset.length === 0) return null;
        return result.recordset[0].Status === 'D';
    } finally {
        if (connection) await connection.close();
    }
}

async function markRented(isbn, copyNo) {
    let connection;
    try {
        connection = await sql.connect(dbConfig);
        await connection.request()
            .input('isbn', sql.Char(10), isbn)
            .input('copyNo', sql.TinyInt, copyNo)
            .query("UPDATE BookCopy SET Status = 'M' WHERE ISBN = @isbn AND CopyNo = @copyNo");
    } finally {
        if (connection) await connection.close();
    }
}

app.put('/books/:isbn/copies/:copyNo/rent', async (req, res) => {
    /*const isbn = req.params.isbn;
    const copyNo = parseInt(req.params.copyNo); <- greyed out as they are replaced later in Lab/OAL 9. 
    remove the (/*) until you get to that portion.*/
        const { error, value } = copySchema.validate(req.params);
    if (error) return res.status(400).json({ error: error.details[0].message });
    const isbn = value.isbn;
    const copyNo = value.copyNo;

    try {
        const available = await checkAvailable(isbn, copyNo);
        if (available === null) return res.status(404).json({ error: 'Not found' });
        if (available === false) return res.status(409).json({ error: 'Copy is already rented' });
        await markRented(isbn, copyNo);
        res.status(200).json({ ISBN: isbn, copyNo: copyNo, Status: 'M' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Server error' });
    }
});
// Lab 8 OAL ends here.
// Lab 9 begins here:
async function markReturned(isbn, copyNo) {
    let connection;
    try {
        connection = await sql.connect(dbConfig);
        await connection.request()
            .input('isbn', sql.Char(10), isbn)
            .input('copyNo', sql.TinyInt, copyNo)
            .query("UPDATE BookCopy SET Status = 'D' WHERE ISBN = @isbn AND CopyNo = @copyNo");
            /* You intentionally break the code here for OAL 9 by rewriting 'Status'
            to a typo like stauts or stuats. Be sure to change it back afterward.*/
    } finally {
        if (connection) await connection.close();
    }
}

app.put('/books/:isbn/copies/:copyNo/return', async (req, res) => {
    const { error, value } = copySchema.validate(req.params);
    if (error) return res.status(400).json({ error: error.details[0].message });
    try {
        const available = await checkAvailable(value.isbn, value.copyNo);
        if (available === null) return res.status(404).json({ error: 'Not found' });
        if (available === true) return res.status(409).json({ error: 'Copy is not rented' });
        await markReturned(value.isbn, value.copyNo);
        res.status(200).json({ ISBN: value.isbn, copyNo: value.copyNo, Status: 'D' });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Server error' });
    }
});



app.listen(3000, () => {
    console.log('Listening on port 3000');
    });