package com.angel.modal;

import jakarta.persistence.*;
import lombok.Data;

@Entity
@Data
public class ServiceOffering {
    @Id
    @GeneratedValue(strategy = GenerationType.AUTO)
    private Long id;
    @Column(nullable = false)
    private String name;
    @Column(nullable = false, length = 1000)
    private String description;
    @Column(nullable = false)
    private int price;
    @Column(nullable = false)
    private int duration;
    @Column(nullable = false)
    private Long salonId;
    @Column(nullable = false)
    private Long categoryId;
    @Column(length = 1000)
    private String image;
}
